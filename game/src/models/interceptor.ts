import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/examples/jsm/geometries/RoundedBoxGeometry.js';
import { U, V3 } from '../core/math';
import { scene } from '../render/renderer';
import { TEX } from '../render/textures';
import { writeBolt } from '../render/vfx';

function emissive(hex: number, k: number): THREE.MeshBasicMaterial {
  return new THREE.MeshBasicMaterial({
    color: new THREE.Color(hex).multiplyScalar(k),
    toneMapped: false,
  });
}

const HOVER_PLUME_VS = /* glsl */ `
  varying vec2 vUv;
  void main() {
    vUv = uv;
    gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
  }`;

const HOVER_PLUME_FS = /* glsl */ `
  uniform float uTime;
  uniform float uThrust;
  uniform float uCharge;
  uniform float uPower;
  varying vec2 vUv;
  void main() {
    float y = vUv.y; // 0.0 = wide base under wheel, 1.0 = tapered bottom tip
    float ang = vUv.x * 6.2831853;
    float w1 = 0.5 + 0.5 * sin(ang * 6.0 + uTime * 11.0 - y * 10.0);
    float w2 = 0.5 + 0.5 * sin(ang * 11.0 - uTime * 16.0 - y * 16.0);
    float streaks = mix(0.45, 1.18, w1 * 0.6 + w2 * 0.4);
    float fade = smoothstep(1.0, 0.12, y) * smoothstep(0.0, 0.06, y);
    float core = exp(-y * 4.4);
    float mid = exp(-y * 2.1) * streaks;
    vec3 colBlue = vec3(0.10, 0.52, 0.98);
    vec3 colCore = vec3(0.58, 0.86, 1.0);
    vec3 colCharge = mix(colBlue, vec3(0.52, 0.72, 1.0), uCharge * 0.4);
    vec3 col = mix(colCharge, colCore, core * 0.75);
    float boost = (0.48 + uThrust * 0.24 + uCharge * 0.28) * uPower;
    float alpha = clamp((core * 0.65 + mid * 0.42) * fade * boost, 0.0, 0.78);
    gl_FragColor = vec4(col * (0.62 + core * 0.42) * boost, alpha);
  }`;

const LIGHTNING_AURA_VS = /* glsl */ `
  varying vec3 vViewNormal;
  varying vec3 vViewDir;
  varying vec3 vLocalPos;
  void main() {
    vec4 mvPos = modelViewMatrix * vec4(position, 1.0);
    vViewNormal = normalize(normalMatrix * normal);
    vViewDir = normalize(-mvPos.xyz);
    vLocalPos = position;
    gl_Position = projectionMatrix * mvPos;
  }`;

const LIGHTNING_AURA_FS = /* glsl */ `
  uniform float uTime;
  uniform float uCharge;
  uniform float uPower;
  varying vec3 vViewNormal;
  varying vec3 vViewDir;
  varying vec3 vLocalPos;
  void main() {
    float ndv = clamp(abs(dot(normalize(vViewNormal), normalize(vViewDir))), 0.0, 1.0);
    float halo = pow(ndv, 2.6);
    float shimmer = 0.90 + 0.10 * sin(vLocalPos.x * 2.4 - uTime * 3.6) * cos(vLocalPos.y * 3.0 + uTime * 2.7);
    vec3 outerCol = vec3(0.38, 0.58, 1.0);
    vec3 innerCol = vec3(0.76, 0.90, 1.0);
    vec3 col = mix(outerCol, innerCol, ndv) * shimmer;
    float intensity = (0.28 + uCharge * 0.24) * uPower;
    gl_FragColor = vec4(col * halo * intensity, halo * clamp(0.45 * intensity, 0.0, 0.55));
  }`;

export interface VehicleUpdateOpts {
  charge?: number;
  thrust?: number;
  power?: number;
  /** 0 = vertical road wheels on ground, 1 = folded horizontal hover thrusters (default 1). */
  hover?: number;
  /** Wheel spin delta in radians applied when wheels are vertical (`hover < 1`). */
  wheelSpin?: number;
}

export interface VehicleRig {
  root: THREE.Group;
  body: THREE.Group;
  spot: THREE.SpotLight;
  glowLight: THREE.PointLight;
  discharges: THREE.Vector3[];
  update: (dt: number, t: number, opts?: VehicleUpdateOpts) => void;
}

/**
 * Retro-industrial 1980s gullwing wedge time-machine interceptor built procedurally:
 * sculpted brushed stainless flanks with wheel-arch cutouts, recessed quad-headlight
 * front fascia + dynamic grille badge, framed gullwing greenhouse with toll-window split
 * & cockpit interior, exposed rear nuclear reactor + Mr. Fusion tower, twin upward-angled
 * trapezoidal steam vents, multi-cell grid taillights + dynamic plate, wraparound cyan
 * flux bands, braided copper/black arch conduits, and 4 articulated folded hover wheels
 * with custom-shader blue-white plasma plumes.
 */
export function createInterceptor(): VehicleRig {
  const root = new THREE.Group(); // Oriented via lookAt (+Z forward)
  const body = new THREE.Group(); // Modeled with +X forward
  body.rotation.y = -Math.PI / 2;
  root.add(body);

  // PBR Materials
  const stainless = new THREE.MeshStandardMaterial({
    color: 0xe4ebf4,
    map: TEX.brushed,
    bumpMap: TEX.brushedBump,
    bumpScale: 0.008,
    metalness: 0.82,
    roughness: 0.25,
    emissive: 0x162436,
    emissiveIntensity: 0.34,
    envMapIntensity: 1.65,
  });
  const stainlessDark = new THREE.MeshStandardMaterial({
    color: 0x9aa6b6,
    map: TEX.brushed,
    metalness: 0.78,
    roughness: 0.32,
    emissive: 0x0e1826,
    emissiveIntensity: 0.25,
    envMapIntensity: 1.35,
  });
  const bumperGrey = new THREE.MeshStandardMaterial({
    color: 0x222833,
    metalness: 0.22,
    roughness: 0.62,
    emissive: 0x080c14,
    emissiveIntensity: 0.25,
  });
  const trim = new THREE.MeshStandardMaterial({
    color: 0x10151e,
    metalness: 0.35,
    roughness: 0.52,
    emissive: 0x05080f,
    emissiveIntensity: 0.2,
  });
  const glass = new THREE.MeshPhysicalMaterial({
    color: 0x08131f,
    metalness: 0.15,
    roughness: 0.05,
    clearcoat: 1,
    clearcoatRoughness: 0.04,
    transparent: true,
    opacity: 0.66,
    envMapIntensity: 1.75,
  });
  const copperCable = new THREE.MeshStandardMaterial({
    color: 0xb56b38,
    metalness: 0.65,
    roughness: 0.34,
  });
  const corrugatedPipe = new THREE.MeshStandardMaterial({
    color: 0xbac4d1,
    metalness: 0.88,
    roughness: 0.26,
    envMapIntensity: 1.3,
  });
  const reactorWhite = new THREE.MeshStandardMaterial({
    color: 0xf1f5f9,
    metalness: 0.15,
    roughness: 0.24,
  });
  const reactorRed = new THREE.MeshStandardMaterial({
    color: 0xdc2626,
    metalness: 0.3,
    roughness: 0.35,
  });
  const tireMat = new THREE.MeshStandardMaterial({
    color: 0x1c222d,
    map: TEX.tireTread,
    bumpMap: TEX.tireTreadBump,
    bumpScale: 0.025,
    roughness: 0.82,
    metalness: 0.08,
    emissive: 0x060a12,
    emissiveIntensity: 0.22,
  });
  const tireSideMat = new THREE.MeshStandardMaterial({
    color: 0x0e121a,
    roughness: 0.86,
    metalness: 0.06,
  });
  const rimMat = new THREE.MeshStandardMaterial({
    color: 0xaab4c2,
    metalness: 0.92,
    roughness: 0.2,
    envMapIntensity: 1.4,
  });

  // Calibrated HDR Emissives (sub-bloom at cruise so chassis stays crisp)
  const fluxBandMat = emissive(0x32c4ff, 0.92);
  const wheelEmitMat = emissive(0x70dcff, 1.35);
  const headlightMat = emissive(0xeef6ff, 1.28);
  const amberSignalMat = emissive(0xff9a1a, 1.05);
  const ventGlowMat = emissive(0x28a8ff, 0.55);
  const fluxCoreMat = emissive(0x4cc8ff, 0.95);
  const fluxCapacitorMat = emissive(0xffe69a, 1.15);
  const taillightMat = new THREE.MeshBasicMaterial({
    map: TEX.taillightGrid,
    color: new THREE.Color(1.08, 1.08, 1.08),
    toneMapped: false,
  });

  // =========================================================================
  // 1. SCULPTED WEDGE CHASSIS WITH AUTHENTIC WHEEL-ARCH CUTOUTS
  // =========================================================================

  // Inner dark structural underbody tub & 4 recessed wheel-well liners
  const underTub = new THREE.Mesh(new THREE.BoxGeometry(4.48, 0.42, 1.32), trim);
  underTub.position.set(0.02, 0.44, 0);
  body.add(underTub);

  const wellGeo = new THREE.CylinderGeometry(0.49, 0.49, 0.42, 20, 1, true, 0, Math.PI);
  wellGeo.rotateZ(Math.PI / 2);
  const wellMat = new THREE.MeshStandardMaterial({
    color: 0x06080d,
    roughness: 0.9,
    side: THREE.DoubleSide,
  });
  [
    { x: 1.46, y: 0.27, z: 0.78 },
    { x: 1.46, y: 0.27, z: -0.78 },
    { x: -1.42, y: 0.28, z: 0.78 },
    { x: -1.42, y: 0.28, z: -0.78 },
  ].forEach((w) => {
    const liner = new THREE.Mesh(wellGeo, wellMat);
    liner.rotation.x = Math.PI / 2;
    liner.position.set(w.x, w.y, w.z);
    body.add(liner);
  });

  // Left & Right outer stainless wedge flanks with semicircular wheel-arch cutouts
  const flankShape = new THREE.Shape();
  flankShape.moveTo(-2.46, 0.24);
  flankShape.lineTo(-1.91, 0.24);
  flankShape.absarc(-1.42, 0.26, 0.49, Math.PI, 0, true);
  flankShape.lineTo(-0.93, 0.24);
  flankShape.lineTo(0.99, 0.24);
  flankShape.absarc(1.46, 0.25, 0.47, Math.PI, 0, true);
  flankShape.lineTo(1.93, 0.24);
  flankShape.lineTo(2.48, 0.26);
  flankShape.lineTo(2.56, 0.42);
  flankShape.lineTo(2.56, 0.59);
  flankShape.lineTo(1.65, 0.77);
  flankShape.lineTo(0.98, 0.85);
  flankShape.lineTo(-2.22, 0.87);
  flankShape.lineTo(-2.46, 0.74);
  flankShape.lineTo(-2.48, 0.36);
  flankShape.closePath();

  const flankGeo = new THREE.ExtrudeGeometry(flankShape, {
    depth: 0.36,
    bevelEnabled: true,
    bevelThickness: 0.05,
    bevelSize: 0.04,
    bevelSegments: 3,
    curveSegments: 16,
  });
  flankGeo.translate(0, 0, -0.18);

  [-0.76, 0.76].forEach((z) => {
    const flank = new THREE.Mesh(flankGeo, stainless);
    flank.position.z = z;
    body.add(flank);
  });

  // Central sealed hood, cowl & rear deck floor core
  const centerShape = new THREE.Shape();
  centerShape.moveTo(-2.45, 0.26);
  centerShape.lineTo(2.48, 0.26);
  centerShape.lineTo(2.55, 0.58);
  centerShape.lineTo(1.65, 0.765);
  centerShape.lineTo(0.98, 0.845);
  centerShape.lineTo(-2.22, 0.86);
  centerShape.lineTo(-2.45, 0.72);
  centerShape.closePath();

  const centerGeo = new THREE.ExtrudeGeometry(centerShape, {
    depth: 1.32,
    bevelEnabled: true,
    bevelThickness: 0.04,
    bevelSize: 0.03,
    bevelSegments: 2,
  });
  centerGeo.translate(0, 0, -0.66);
  body.add(new THREE.Mesh(centerGeo, stainless));

  // Raised parallel hood crease ridges
  [-0.44, 0.44].forEach((z) => {
    const ridge = new THREE.Mesh(new RoundedBoxGeometry(1.48, 0.024, 0.075, 2, 0.008), stainless);
    ridge.position.set(1.75, 0.735, z);
    ridge.rotation.z = -0.172;
    body.add(ridge);
  });

  // Body-side horizontal rubbing strips, door handles, rocker sills & wheel-arch flares
  const frontArchFlareGeo = new THREE.TorusGeometry(0.495, 0.022, 8, 22, Math.PI);
  const rearArchFlareGeo = new THREE.TorusGeometry(0.515, 0.022, 8, 22, Math.PI);

  [-1, 1].forEach((side) => {
    // Door-span satin charcoal rubbing strip
    const doorRub = new THREE.Mesh(new RoundedBoxGeometry(1.78, 0.055, 0.04, 2, 0.012), bumperGrey);
    doorRub.position.set(0.02, 0.54, side * 0.995);
    body.add(doorRub);

    // Front & rear quarter rubbing strip extensions
    const frontRub = new THREE.Mesh(new RoundedBoxGeometry(0.52, 0.055, 0.04, 2, 0.012), bumperGrey);
    frontRub.position.set(2.26, 0.52, side * 0.99);
    const rearRub = new THREE.Mesh(new RoundedBoxGeometry(0.48, 0.055, 0.04, 2, 0.012), bumperGrey);
    rearRub.position.set(-2.22, 0.55, side * 0.99);
    body.add(frontRub, rearRub);

    // Flush black door handle & keyhole recess
    const handle = new THREE.Mesh(new RoundedBoxGeometry(0.18, 0.048, 0.024, 2, 0.008), trim);
    handle.position.set(-0.34, 0.73, side * 0.995);
    body.add(handle);

    // Lower dark rocker sill skirt between wheel arches
    const rocker = new THREE.Mesh(new RoundedBoxGeometry(1.86, 0.11, 0.14, 2, 0.025), trim);
    rocker.position.set(0.02, 0.22, side * 0.91);
    body.add(rocker);

    // Black wheel-arch flare lips
    const fFlare = new THREE.Mesh(frontArchFlareGeo, trim);
    fFlare.position.set(1.46, 0.25, side * 0.985);
    const rFlare = new THREE.Mesh(rearArchFlareGeo, trim);
    rFlare.position.set(-1.42, 0.26, side * 0.985);
    body.add(fFlare, rFlare);
  });

  // =========================================================================
  // 2. RECESSED FRONT FASCIA, QUAD HEADLIGHTS & GRILLE BADGE
  // =========================================================================

  // Overhanging upper stainless nose lip
  const noseLip = new THREE.Mesh(new RoundedBoxGeometry(0.16, 0.055, 1.98, 2, 0.02), stainless);
  noseLip.position.set(2.58, 0.59, 0);
  body.add(noseLip);

  // Recessed dark grille housing
  const grilleBay = new THREE.Mesh(new RoundedBoxGeometry(0.12, 0.165, 1.94, 2, 0.018), trim);
  grilleBay.position.set(2.56, 0.49, 0);
  body.add(grilleBay);

  // Dynamic lore-driven front grille badge
  const grillePlate = new THREE.Mesh(
    new THREE.PlaneGeometry(0.56, 0.14),
    new THREE.MeshBasicMaterial({ map: TEX.grilleBadge })
  );
  grillePlate.position.set(2.625, 0.495, 0);
  grillePlate.rotation.y = Math.PI / 2;
  body.add(grillePlate);

  // Quad recessed rectangular headlights + dark bezels + outer amber markers
  [-0.76, -0.51, 0.51, 0.76].forEach((z) => {
    const bezel = new THREE.Mesh(new THREE.BoxGeometry(0.04, 0.11, 0.21), trim);
    bezel.position.set(2.605, 0.495, z);
    const lens = new THREE.Mesh(new THREE.BoxGeometry(0.026, 0.082, 0.175), headlightMat);
    lens.position.set(2.616, 0.495, z);
    body.add(bezel, lens);
  });
  [-0.93, 0.93].forEach((z) => {
    const marker = new THREE.Mesh(new THREE.BoxGeometry(0.032, 0.068, 0.085), amberSignalMat);
    marker.position.set(2.608, 0.495, z);
    body.add(marker);
  });

  // Charcoal urethane front bumper + recessed lower chin spoiler
  const frontBumper = new THREE.Mesh(new RoundedBoxGeometry(0.2, 0.15, 2.02, 2, 0.035), bumperGrey);
  frontBumper.position.set(2.56, 0.355, 0);
  const chinSpoiler = new THREE.Mesh(new RoundedBoxGeometry(0.32, 0.09, 1.84, 2, 0.02), trim);
  chinSpoiler.position.set(2.38, 0.225, 0);
  body.add(frontBumper, chinSpoiler);

  // =========================================================================
  // 3. GULLWING GREENHOUSE, FRAMED WINDOWS, COCKPIT INTERIOR & C-PILLARS
  // =========================================================================

  // Cockpit interior (visible through translucent glass)
  const dash = new THREE.Mesh(new RoundedBoxGeometry(0.42, 0.18, 1.24, 2, 0.03), trim);
  dash.position.set(0.68, 0.88, 0);
  body.add(dash);

  const steeringWheel = new THREE.Mesh(new THREE.TorusGeometry(0.11, 0.016, 8, 18), trim);
  steeringWheel.position.set(0.44, 0.96, -0.32);
  steeringWheel.rotation.y = Math.PI / 2;
  steeringWheel.rotation.x = -0.32;
  body.add(steeringWheel);

  // Miniature Time Circuits LED display pixels on dash console
  const tcRed = emissive(0xff3b30, 2.0);
  const tcGreen = emissive(0x22c55e, 2.0);
  const tcAmber = emissive(0xf59e0b, 2.0);
  [tcRed, tcGreen, tcAmber].forEach((mat, idx) => {
    const led = new THREE.Mesh(new THREE.BoxGeometry(0.025, 0.022, 0.12), mat);
    led.position.set(0.55, 0.97 - idx * 0.03, 0.05);
    body.add(led);
  });

  // Twin contoured bucket seats
  [-0.32, 0.32].forEach((z) => {
    const seatBack = new THREE.Mesh(new RoundedBoxGeometry(0.1, 0.42, 0.36, 2, 0.025), bumperGrey);
    seatBack.position.set(-0.22, 0.95, z);
    seatBack.rotation.z = 0.28;
    const seatBase = new THREE.Mesh(new RoundedBoxGeometry(0.36, 0.09, 0.36, 2, 0.02), bumperGrey);
    seatBase.position.set(0.02, 0.78, z);
    body.add(seatBack, seatBase);
  });

  // Rear cabin bulkhead with glowing Y-shaped Flux Capacitor
  const bulkhead = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.42, 1.18), trim);
  bulkhead.position.set(-0.48, 1.0, 0);
  body.add(bulkhead);

  const fluxBox = new THREE.Mesh(new RoundedBoxGeometry(0.07, 0.17, 0.14, 2, 0.015), bumperGrey);
  fluxBox.position.set(-0.42, 1.09, 0);
  body.add(fluxBox);
  const fluxLegDown = new THREE.Mesh(new THREE.BoxGeometry(0.02, 0.065, 0.016), fluxCapacitorMat);
  fluxLegDown.position.set(-0.382, 1.055, 0);
  const fluxLegL = new THREE.Mesh(new THREE.BoxGeometry(0.02, 0.065, 0.016), fluxCapacitorMat);
  fluxLegL.position.set(-0.382, 1.115, -0.024);
  fluxLegL.rotation.x = 0.58;
  const fluxLegR = new THREE.Mesh(new THREE.BoxGeometry(0.02, 0.065, 0.016), fluxCapacitorMat);
  fluxLegR.position.set(-0.382, 1.115, 0.024);
  fluxLegR.rotation.x = -0.58;
  body.add(fluxLegDown, fluxLegL, fluxLegR);

  // Translucent wedge cabin greenhouse
  const cabShape = new THREE.Shape();
  cabShape.moveTo(0.96, 0.84);
  cabShape.lineTo(0.14, 1.31);
  cabShape.lineTo(-0.56, 1.32);
  cabShape.lineTo(-0.78, 0.86);
  cabShape.closePath();

  const cabGeo = new THREE.ExtrudeGeometry(cabShape, {
    depth: 1.32,
    bevelEnabled: true,
    bevelThickness: 0.04,
    bevelSize: 0.03,
    bevelSegments: 2,
  });
  cabGeo.translate(0, 0, -0.66);
  body.add(new THREE.Mesh(cabGeo, glass));

  // Brushed stainless T-panel roof + transverse black hardware rack
  const roofPanel = new THREE.Mesh(new RoundedBoxGeometry(0.76, 0.055, 1.18, 2, 0.018), stainless);
  roofPanel.position.set(-0.22, 1.335, 0);
  body.add(roofPanel);

  const roofRack = new THREE.Mesh(new RoundedBoxGeometry(0.24, 0.045, 1.24, 2, 0.012), stainlessDark);
  roofRack.position.set(-0.48, 1.375, 0);
  const roofSensor = new THREE.Mesh(new RoundedBoxGeometry(0.14, 0.065, 0.28, 2, 0.012), trim);
  roofSensor.position.set(-0.46, 1.415, 0);
  body.add(roofRack, roofSensor);

  // Canted A-pillars, B-pillars, toll-window split bars, wipers & side mirrors
  [-1, 1].forEach((side) => {
    // A-pillar along windshield rake
    const aPillar = new THREE.Mesh(new THREE.BoxGeometry(0.96, 0.05, 0.065), trim);
    aPillar.position.set(0.54, 1.085, side * 0.69);
    aPillar.rotation.z = -0.525;
    aPillar.rotation.y = side * 0.08;
    body.add(aPillar);

    // Roof side drip-rail trim
    const roofTrim = new THREE.Mesh(new THREE.BoxGeometry(0.76, 0.045, 0.055), trim);
    roofTrim.position.set(-0.22, 1.32, side * 0.675);
    body.add(roofTrim);

    // Side window lower black sill & B-pillar divider
    const winSill = new THREE.Mesh(new THREE.BoxGeometry(1.52, 0.038, 0.045), trim);
    winSill.position.set(0.14, 0.865, side * 0.745);
    const bPillar = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.46, 0.05), trim);
    bPillar.position.set(-0.42, 1.09, side * 0.70);
    bPillar.rotation.z = -0.14;
    body.add(winSill, bPillar);

    // Signature DeLorean split drop-down toll-window horizontal divider bar
    const tollSplit = new THREE.Mesh(new THREE.BoxGeometry(0.58, 0.024, 0.028), trim);
    tollSplit.position.set(0.12, 1.01, side * 0.725);
    const tollVert = new THREE.Mesh(new THREE.BoxGeometry(0.024, 0.16, 0.028), trim);
    tollVert.position.set(-0.16, 0.94, side * 0.732);
    body.add(tollSplit, tollVert);

    // Side mirror on angled stalk
    const stalk = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.035, 0.14), trim);
    stalk.position.set(0.64, 0.90, side * 0.85);
    const mirrorHousing = new THREE.Mesh(new RoundedBoxGeometry(0.16, 0.095, 0.18, 2, 0.028), trim);
    mirrorHousing.position.set(0.60, 0.935, side * 0.95);
    mirrorHousing.rotation.y = side * -0.18;
    body.add(stalk, mirrorHousing);

    // Windshield wiper
    const wiper = new THREE.Mesh(new THREE.BoxGeometry(0.02, 0.018, 0.48), trim);
    wiper.position.set(0.92, 0.885, side * 0.28);
    wiper.rotation.y = 0.28;
    body.add(wiper);
  });

  // Fastback stainless C-pillar flying buttresses framing the rear reactor bay
  const buttressShape = new THREE.Shape();
  buttressShape.moveTo(-0.54, 1.33);
  buttressShape.lineTo(-0.78, 1.30);
  buttressShape.lineTo(-2.22, 0.87);
  buttressShape.lineTo(-0.56, 0.85);
  buttressShape.closePath();

  const buttressGeo = new THREE.ExtrudeGeometry(buttressShape, {
    depth: 0.18,
    bevelEnabled: true,
    bevelThickness: 0.025,
    bevelSize: 0.02,
    bevelSegments: 2,
  });
  buttressGeo.translate(0, 0, -0.09);

  [-0.76, 0.76].forEach((z) => {
    const buttress = new THREE.Mesh(buttressGeo, stainless);
    buttress.position.z = z;
    body.add(buttress);
  });

  // =========================================================================
  // 4. EXPOSED REAR REACTOR BAY, MR. FUSION & TWIN TRAPEZOIDAL STEAM VENTS
  // =========================================================================

  // Recessed dark reactor bay floor + rear cabin louvered bulkhead screen
  const reactorBed = new THREE.Mesh(new THREE.BoxGeometry(1.58, 0.06, 1.24), trim);
  reactorBed.position.set(-1.46, 0.85, 0);
  body.add(reactorBed);

  for (let i = 0; i < 4; i++) {
    const louver = new THREE.Mesh(new THREE.BoxGeometry(0.11, 0.028, 1.12), trim);
    louver.position.set(-0.72 - i * 0.11, 1.16 - i * 0.065, 0);
    louver.rotation.z = -0.32;
    body.add(louver);
  }

  // Central machined reactor collar + Mr. Fusion tower
  const reactorDeckRing = new THREE.Mesh(new THREE.CylinderGeometry(0.38, 0.42, 0.07, 24), stainlessDark);
  reactorDeckRing.position.set(-1.46, 0.89, 0);
  const reactorGlowRing = new THREE.Mesh(new THREE.TorusGeometry(0.32, 0.024, 8, 24), fluxCoreMat);
  reactorGlowRing.rotation.x = Math.PI / 2;
  reactorGlowRing.position.set(-1.46, 0.935, 0);
  const reactorCollar = new THREE.Mesh(new THREE.CylinderGeometry(0.24, 0.34, 0.14, 20), trim);
  reactorCollar.position.set(-1.46, 0.99, 0);

  // Mr. Fusion body (tapered alloy base -> black clamp -> white cylinder -> red/black cap)
  const fusionFunnel = new THREE.Mesh(new THREE.CylinderGeometry(0.19, 0.15, 0.12, 20), stainlessDark);
  fusionFunnel.position.set(-1.46, 1.11, 0);
  const fusionClamp = new THREE.Mesh(new THREE.CylinderGeometry(0.198, 0.198, 0.045, 20), trim);
  fusionClamp.position.set(-1.46, 1.18, 0);
  const fusionBody = new THREE.Mesh(new THREE.CylinderGeometry(0.185, 0.185, 0.24, 20), reactorWhite);
  fusionBody.position.set(-1.46, 1.32, 0);
  const fusionStripe = new THREE.Mesh(new THREE.CylinderGeometry(0.19, 0.19, 0.032, 20), reactorRed);
  fusionStripe.position.set(-1.46, 1.37, 0);
  const fusionCap = new THREE.Mesh(new THREE.CylinderGeometry(0.195, 0.195, 0.06, 20), trim);
  fusionCap.position.set(-1.46, 1.465, 0);
  const fusionLatch = new THREE.Mesh(new RoundedBoxGeometry(0.08, 0.04, 0.11, 2, 0.01), reactorRed);
  fusionLatch.position.set(-1.46, 1.505, 0);
  body.add(
    reactorDeckRing,
    reactorGlowRing,
    reactorCollar,
    fusionFunnel,
    fusionClamp,
    fusionBody,
    fusionStripe,
    fusionCap,
    fusionLatch
  );

  // Flanking reactor canisters & metallic plumbing tubes
  [-1, 1].forEach((side) => {
    const redCan = new THREE.Mesh(new THREE.CylinderGeometry(0.09, 0.09, 0.22, 14), reactorRed);
    redCan.rotation.z = Math.PI / 2;
    redCan.position.set(-1.14, 0.96, side * 0.36);
    const silverCan = new THREE.Mesh(new THREE.CylinderGeometry(0.075, 0.075, 0.24, 14), stainlessDark);
    silverCan.rotation.z = Math.PI / 2;
    silverCan.position.set(-1.52, 0.95, side * 0.44);
    body.add(redCan, silverCan);

    const pipeCurve = new THREE.CatmullRomCurve3([
      new THREE.Vector3(-1.05, 0.95, side * 0.36),
      new THREE.Vector3(-1.32, 1.04, side * 0.52),
      new THREE.Vector3(-1.76, 0.96, side * 0.46),
    ]);
    const pipe = new THREE.Mesh(new THREE.TubeGeometry(pipeCurve, 12, 0.024, 8, false), corrugatedPipe);
    body.add(pipe);
  });

  // Twin large upward-angled trapezoidal black steam vents
  const ventShape = new THREE.Shape();
  ventShape.moveTo(0.28, -0.06);
  ventShape.lineTo(-0.34, -0.10);
  ventShape.lineTo(-0.46, 0.34);
  ventShape.lineTo(0.06, 0.28);
  ventShape.closePath();

  const ventGeo = new THREE.ExtrudeGeometry(ventShape, {
    depth: 0.44,
    bevelEnabled: true,
    bevelThickness: 0.025,
    bevelSize: 0.02,
    bevelSegments: 2,
  });
  ventGeo.translate(0, 0, -0.22);

  const ventPlumes: THREE.Mesh[] = [];
  const ventPlumeMat = new THREE.MeshBasicMaterial({
    color: new THREE.Color(0x48c4ff).multiplyScalar(0.65),
    transparent: true,
    opacity: 0.1,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
    side: THREE.DoubleSide,
    toneMapped: false,
  });
  const ventPlumeGeo = new THREE.ConeGeometry(0.16, 1.1, 14, 1, true);
  ventPlumeGeo.translate(0, 0.55, 0);

  [-0.46, 0.46].forEach((z) => {
    const ventGroup = new THREE.Group();
    ventGroup.position.set(-2.06, 0.98, z);

    const ventHousing = new THREE.Mesh(ventGeo, trim);
    ventGroup.add(ventHousing);

    // Recessed glowing vent interior & horizontal baffle slats
    const glowCore = new THREE.Mesh(new THREE.PlaneGeometry(0.36, 0.32), ventGlowMat);
    glowCore.position.set(-0.39, 0.11, 0);
    glowCore.rotation.y = -Math.PI / 2;
    glowCore.rotation.x = 0.26;
    ventGroup.add(glowCore);

    for (let s = 0; s < 3; s++) {
      const baffle = new THREE.Mesh(new THREE.BoxGeometry(0.12, 0.022, 0.38), stainlessDark);
      baffle.position.set(-0.38 - s * 0.02, 0.01 + s * 0.1, 0);
      ventGroup.add(baffle);
    }
    [-0.11, 0.11].forEach((vz) => {
      const vSlat = new THREE.Mesh(new THREE.BoxGeometry(0.11, 0.33, 0.022), stainlessDark);
      vSlat.position.set(-0.4, 0.11, vz);
      vSlat.rotation.z = 0.2;
      ventGroup.add(vSlat);
    });

    // Subtle plasma vent thrust plume aligned with upward-rearward vent exit
    const plume = new THREE.Mesh(ventPlumeGeo, ventPlumeMat);
    plume.position.set(-0.42, 0.12, 0);
    plume.rotation.z = Math.PI / 2 + 0.24;
    ventGroup.add(plume);
    ventPlumes.push(plume);

    body.add(ventGroup);
  });

  // =========================================================================
  // 5. REAR FASCIA, MULTI-CELL GRID TAILLIGHTS & LICENSE PLATE
  // =========================================================================

  const rearPanel = new THREE.Mesh(new RoundedBoxGeometry(0.12, 0.22, 1.94, 2, 0.018), trim);
  rearPanel.position.set(-2.46, 0.58, 0);
  const rearUpperLip = new THREE.Mesh(new RoundedBoxGeometry(0.14, 0.055, 1.98, 2, 0.018), stainless);
  rearUpperLip.position.set(-2.44, 0.72, 0);
  const rearBumper = new THREE.Mesh(new RoundedBoxGeometry(0.18, 0.15, 2.02, 2, 0.035), bumperGrey);
  rearBumper.position.set(-2.46, 0.38, 0);
  body.add(rearPanel, rearUpperLip, rearBumper);

  // Twin subtle lower exhaust outlets
  [-0.58, 0.58].forEach((z) => {
    const tip = new THREE.Mesh(new THREE.CylinderGeometry(0.042, 0.042, 0.16, 12), stainlessDark);
    tip.rotation.z = Math.PI / 2;
    tip.position.set(-2.50, 0.24, z);
    body.add(tip);
  });

  // Multi-cell grid taillights (flip UVs on +Z side so amber turn cells sit symmetrically outside)
  const tailGeoLeft = new THREE.PlaneGeometry(0.56, 0.17);
  const tailGeoRight = tailGeoLeft.clone();
  const uvRight = tailGeoRight.attributes.uv;
  for (let i = 0; i < uvRight.count; i++) {
    uvRight.setX(i, 1 - uvRight.getX(i));
  }
  uvRight.needsUpdate = true;

  const tailLeft = new THREE.Mesh(tailGeoLeft, taillightMat);
  tailLeft.position.set(-2.525, 0.58, -0.65);
  tailLeft.rotation.y = -Math.PI / 2;

  const tailRight = new THREE.Mesh(tailGeoRight, taillightMat);
  tailRight.position.set(-2.525, 0.58, 0.65);
  tailRight.rotation.y = -Math.PI / 2;
  body.add(tailLeft, tailRight);

  // Dynamic lore-driven rear license plate
  const rearPlate = new THREE.Mesh(
    new THREE.PlaneGeometry(0.48, 0.22),
    new THREE.MeshBasicMaterial({ map: TEX.plate })
  );
  rearPlate.position.set(-2.528, 0.56, 0);
  rearPlate.rotation.y = -Math.PI / 2;
  body.add(rearPlate);

  // =========================================================================
  // 6. WRAPAROUND CYAN FLUX BANDS & BRAIDED EXTERNAL CONDUITS
  // =========================================================================

  // Front wraparound double cyan flux emitter bands
  [0.33, 0.385].forEach((y) => {
    const frontCurve = new THREE.CatmullRomCurve3([
      new THREE.Vector3(2.04, y, -1.03),
      new THREE.Vector3(2.56, y, -1.02),
      new THREE.Vector3(2.67, y, -0.84),
      new THREE.Vector3(2.685, y, 0),
      new THREE.Vector3(2.67, y, 0.84),
      new THREE.Vector3(2.56, y, 1.02),
      new THREE.Vector3(2.04, y, 1.03),
    ]);
    const band = new THREE.Mesh(new THREE.TubeGeometry(frontCurve, 34, 0.015, 8, false), fluxBandMat);
    body.add(band);
  });

  // Rear C-pillar & corner wraparound double flux emitter bands + braided arch conduits
  const clampGeo = new THREE.TorusGeometry(0.032, 0.008, 6, 12);
  [-1, 1].forEach((side) => {
    // Double cyan flux rails from roof rack -> C-pillar -> rear quarter -> rear corner
    [-0.026, 0.026].forEach((dz) => {
      const rearFluxCurve = new THREE.CatmullRomCurve3([
        new THREE.Vector3(-0.54, 1.36, side * (0.58 + dz)),
        new THREE.Vector3(-0.78, 1.29, side * (0.76 + dz)),
        new THREE.Vector3(-1.26, 0.92, side * (0.98 + dz)),
        new THREE.Vector3(-1.92, 0.87, side * (1.01 + dz)),
        new THREE.Vector3(-2.46, 0.78, side * (0.97 + dz)),
        new THREE.Vector3(-2.52, 0.44, side * (0.86 + dz)),
      ]);
      const rail = new THREE.Mesh(new THREE.TubeGeometry(rearFluxCurve, 28, 0.013, 8, false), fluxBandMat);
      body.add(rail);
    });

    // Front junction box behind front bumper
    const jBox = new THREE.Mesh(new RoundedBoxGeometry(0.18, 0.16, 0.09, 2, 0.015), trim);
    jBox.position.set(2.04, 0.39, side * 1.01);
    body.add(jBox);

    // Braided copper + black cables arcing tightly over front wheel arch
    const fArchCopperCurve = new THREE.CatmullRomCurve3([
      new THREE.Vector3(1.98, 0.44, side * 1.015),
      new THREE.Vector3(1.76, 0.69, side * 1.015),
      new THREE.Vector3(1.46, 0.77, side * 1.015),
      new THREE.Vector3(1.14, 0.66, side * 1.015),
      new THREE.Vector3(0.95, 0.28, side * 1.015),
    ]);
    const fArchCopper = new THREE.Mesh(
      new THREE.TubeGeometry(fArchCopperCurve, 20, 0.019, 8, false),
      copperCable
    );
    const fArchBlack = new THREE.Mesh(
      new THREE.TubeGeometry(
        new THREE.CatmullRomCurve3([
          new THREE.Vector3(1.98, 0.47, side * 1.005),
          new THREE.Vector3(1.76, 0.72, side * 1.005),
          new THREE.Vector3(1.46, 0.80, side * 1.005),
          new THREE.Vector3(1.14, 0.69, side * 1.005),
          new THREE.Vector3(0.94, 0.30, side * 1.005),
        ]),
        20,
        0.015,
        8,
        false
      ),
      trim
    );
    body.add(fArchCopper, fArchBlack);

    // Small black clamp bands along front arch cable
    [0.2, 0.45, 0.7, 0.88].forEach((u) => {
      const pt = fArchCopperCurve.getPoint(u);
      const clamp = new THREE.Mesh(clampGeo, trim);
      clamp.position.copy(pt);
      clamp.rotation.y = Math.PI / 2;
      body.add(clamp);
    });

    // Horizontal corrugated rocker-sill conduit connecting front arch to rear arch
    const rockerPipe = new THREE.Mesh(new THREE.CylinderGeometry(0.028, 0.028, 1.84, 12), corrugatedPipe);
    rockerPipe.rotation.z = Math.PI / 2;
    rockerPipe.position.set(0.02, 0.25, side * 1.015);
    body.add(rockerPipe);

    // Rear wheel-arch braided cable sweeping into the rear reactor bay
    const rArchCurve = new THREE.CatmullRomCurve3([
      new THREE.Vector3(-0.90, 0.27, side * 1.015),
      new THREE.Vector3(-1.02, 0.64, side * 1.02),
      new THREE.Vector3(-1.26, 0.89, side * 1.02),
      new THREE.Vector3(-1.42, 0.94, side * 0.82),
    ]);
    const rArchPipe = new THREE.Mesh(new THREE.TubeGeometry(rArchCurve, 16, 0.019, 8, false), copperCable);
    body.add(rArchPipe);
  });

  // =========================================================================
  // 7. 4 ARTICULATED FOLDED HOVER WHEELS + CUSTOM GLSL PLASMA PLUMES
  // =========================================================================

  const WHEEL_CENTERS = [
    { x: 1.46, z: 0.96 },
    { x: 1.46, z: -0.96 },
    { x: -1.42, z: 0.96 },
    { x: -1.42, z: -0.96 },
  ] as const;

  const hoverPlumeMat = new THREE.ShaderMaterial({
    vertexShader: HOVER_PLUME_VS,
    fragmentShader: HOVER_PLUME_FS,
    uniforms: {
      uTime: { value: 0 },
      uThrust: { value: 0.5 },
      uCharge: { value: 0 },
      uPower: { value: 1 },
    },
    transparent: true,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
    side: THREE.DoubleSide,
    toneMapped: false,
  });

  // Single compact tapered plasma cone per wheel (wide base at y = 0, pointed tip at y = -0.72)
  const outerPlumeGeo = new THREE.ConeGeometry(0.28, 0.72, 24, 1, true);
  outerPlumeGeo.rotateX(Math.PI);
  outerPlumeGeo.translate(0, -0.36, 0);

  const hoverHaloMat = new THREE.MeshBasicMaterial({
    map: TEX.soft,
    color: new THREE.Color(0x4cc8ff).multiplyScalar(0.42),
    transparent: true,
    opacity: 0.06,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
    side: THREE.DoubleSide,
    toneMapped: false,
  });

  const tireTreadGeo = new THREE.CylinderGeometry(0.40, 0.40, 0.22, 28, 1, true);
  const tireCapGeo = new THREE.CylinderGeometry(0.40, 0.40, 0.23, 28);
  const rimDishGeo = new THREE.CylinderGeometry(0.26, 0.26, 0.24, 20);
  const spokeGeo = new THREE.BoxGeometry(0.46, 0.245, 0.022);
  const hubGeo = new THREE.CylinderGeometry(0.08, 0.08, 0.255, 12);
  const emitRingGeo = new THREE.TorusGeometry(0.28, 0.018, 8, 24);
  const haloPlaneGeo = new THREE.PlaneGeometry(0.68, 0.68);

  const outerPlumes: THREE.Mesh[] = [];
  const hoverHalos: THREE.Mesh[] = [];
  const wheelPivots: THREE.Group[] = [];
  const wheelAsms: THREE.Group[] = [];
  const wheelSides: number[] = [];

  WHEEL_CENTERS.forEach((wp) => {
    const wheelPivot = new THREE.Group();
    wheelPivot.position.set(wp.x, 0.14, wp.z);

    // Articulated hover suspension strut descending from inside wheel well to wheel hub
    const sideSign = Math.sign(wp.z);
    const strut = new THREE.Mesh(new RoundedBoxGeometry(0.12, 0.26, 0.12, 2, 0.02), trim);
    strut.position.set(0, 0.18, -sideSign * 0.1);
    strut.rotation.x = sideSign * 0.42;
    const knuckle = new THREE.Mesh(new THREE.CylinderGeometry(0.065, 0.065, 0.12, 10), stainlessDark);
    knuckle.position.set(0, 0.08, 0);
    wheelPivot.add(strut, knuckle);

    // Horizontally folded wheel assembly (vertical axle along Y)
    const wheelAsm = new THREE.Group();
    const tireSide = new THREE.Mesh(tireCapGeo, tireSideMat);
    const tireTread = new THREE.Mesh(tireTreadGeo, tireMat);
    const rim = new THREE.Mesh(rimDishGeo, rimMat);
    const hub = new THREE.Mesh(hubGeo, trim);
    wheelAsm.add(tireSide, tireTread, rim, hub);

    // Multi-spoke turbine alloy fins
    for (let sp = 0; sp < 5; sp++) {
      const spoke = new THREE.Mesh(spokeGeo, stainlessDark);
      spoke.rotation.y = (sp * Math.PI) / 5;
      wheelAsm.add(spoke);
    }

    // Underside glowing blue thruster ring
    const emitRing = new THREE.Mesh(emitRingGeo, wheelEmitMat);
    emitRing.rotation.x = Math.PI / 2;
    emitRing.position.y = -0.125;
    wheelAsm.add(emitRing);
    wheelPivot.add(wheelAsm);

    // Compact downward plasma hover plume
    const outerCone = new THREE.Mesh(outerPlumeGeo, hoverPlumeMat);
    outerCone.position.y = -0.13;
    wheelPivot.add(outerCone);
    outerPlumes.push(outerCone);

    const halo = new THREE.Mesh(haloPlaneGeo, hoverHaloMat);
    halo.rotation.x = Math.PI / 2;
    halo.position.y = -0.15;
    wheelPivot.add(halo);
    hoverHalos.push(halo);
    wheelPivots.push(wheelPivot);
    wheelAsms.push(wheelAsm);
    wheelSides.push(sideSign);

    body.add(wheelPivot);
  });

  // Subtle wheel-hover crackling micro-lightning (2 cyan bolts per wheel, zero-GC buffer)
  const W_BOLTS = WHEEL_CENTERS.length * 2;
  const W_SEGS = 4;
  const wheelCyanPos = new Float32Array(W_BOLTS * W_SEGS * 6);
  const wheelCyanGeo = new THREE.BufferGeometry();
  const wheelCyanAttr = new THREE.BufferAttribute(wheelCyanPos, 3).setUsage(THREE.DynamicDrawUsage);
  wheelCyanGeo.setAttribute('position', wheelCyanAttr);
  wheelCyanGeo.setDrawRange(0, 0);
  const wheelCyanMat = new THREE.LineBasicMaterial({
    color: new THREE.Color(0x6ecbff).multiplyScalar(0.95),
    transparent: true,
    opacity: 0.22,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
    toneMapped: false,
  });
  const wheelArcCyan = new THREE.LineSegments(wheelCyanGeo, wheelCyanMat);
  wheelArcCyan.frustumCulled = false;
  body.add(wheelArcCyan);

  // Soft ventral underbody cyan wash
  const underMat = new THREE.MeshBasicMaterial({
    map: TEX.soft,
    color: new THREE.Color(0x4cc8ff).multiplyScalar(0.35),
    transparent: true,
    opacity: 0.05,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
    toneMapped: false,
  });
  const under = new THREE.Mesh(new THREE.PlaneGeometry(3.4, 1.5), underMat);
  under.rotation.x = Math.PI / 2;
  under.position.set(0.05, 0.07, 0);
  body.add(under);

  // 4 green underbody ventral vents visible from low-angle underside views (BTTF II ref)
  const underGreenMat = emissive(0x34d399, 1.35);
  const underVentGeo = new THREE.BoxGeometry(0.42, 0.03, 0.16);
  [-0.55, 0.55].forEach((vx) => {
    [-0.24, 0.24].forEach((vz) => {
      const uv = new THREE.Mesh(underVentGeo, underGreenMat);
      uv.position.set(vx, 0.08, vz);
      body.add(uv);
    });
  });

  // Soft velvety lightning-colored silhouette aura surrounding the car
  const lightningAuraMat = new THREE.ShaderMaterial({
    vertexShader: LIGHTNING_AURA_VS,
    fragmentShader: LIGHTNING_AURA_FS,
    uniforms: {
      uTime: { value: 0 },
      uCharge: { value: 0 },
      uPower: { value: 1 },
    },
    side: THREE.BackSide,
    transparent: true,
    depthTest: true,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
    toneMapped: false,
  });
  const auraMesh = new THREE.Mesh(new THREE.SphereGeometry(1, 32, 24), lightningAuraMat);
  auraMesh.position.set(0.02, 0.66, 0);
  auraMesh.scale.set(3.55, 1.38, 1.78);
  auraMesh.renderOrder = 5;
  body.add(auraMesh);

  // Pre-ignition electrical arcs (active >= 74 MPH)
  const ARCS = 12;
  const ASEG = 4;
  const arcPos = new Float32Array(ARCS * ASEG * 6);
  const arcGeo = new THREE.BufferGeometry();
  const arcAttr = new THREE.BufferAttribute(arcPos, 3).setUsage(THREE.DynamicDrawUsage);
  arcGeo.setAttribute('position', arcAttr);
  arcGeo.setDrawRange(0, 0);
  const arcMat = new THREE.LineBasicMaterial({
    color: new THREE.Color(0.72, 0.86, 1).multiplyScalar(2.4),
    transparent: true,
    opacity: 0,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
    toneMapped: false,
  });
  const arcs = new THREE.LineSegments(arcGeo, arcMat);
  arcs.frustumCulled = false;
  body.add(arcs);

  // =========================================================================
  // 8. CONSTANT 2-LIGHT VEHICLE RIG + SHADOW CASTING + ZERO-GC UPDATE
  // =========================================================================

  const spot = new THREE.SpotLight(0xe8f4ff, 380, 55, 0.42, 0.55, 1.6);
  spot.position.set(0, 0.52, 2.58);
  const spotTarget = new THREE.Object3D();
  spotTarget.position.set(0, -2.2, 16);
  root.add(spot, spotTarget);
  spot.target = spotTarget;

  const glowLight = new THREE.PointLight(0x5fd4ff, 4, 14, 2);
  glowLight.position.set(0, -0.35, 0);
  root.add(glowLight);

  const _shadowBox = new THREE.Box3();
  const _shadowSize = new THREE.Vector3();
  root.traverse((o) => {
    if (
      o instanceof THREE.Mesh &&
      (o.material === stainless || o.material === stainlessDark || o.material === glass)
    ) {
      if (!o.geometry.boundingBox) o.geometry.computeBoundingBox();
      if (o.geometry.boundingBox) {
        _shadowBox.copy(o.geometry.boundingBox);
        _shadowBox.getSize(_shadowSize);
        const vol =
          _shadowSize.x * o.scale.x * (_shadowSize.y * o.scale.y) * (_shadowSize.z * o.scale.z);
        if (vol > 0.25) o.castShadow = true;
      }
    }
  });

  // 3 sequential pre-88 MPH discharge anchor points (front flux band, Mr. Fusion tower, front corner)
  const discharges = [V3(2.35, 0.42, 1.02), V3(-1.48, 1.52, 0), V3(2.66, 0.38, -0.76)];
  let arcTimer = 0;
  let wheelArcTimer = 0;
  const _x = V3();
  const _y = V3();
  const _stepOff = V3();
  const cA = new THREE.Color(0x32c4ff);
  const cB = new THREE.Color(1, 1, 1);
  const cC = new THREE.Color(0xb07bff);
  const cT = new THREE.Color();
  const cFluxBase = new THREE.Color(0x32c4ff);
  const cVentWarm = new THREE.Color(0xffcf70);
  const cVentMix = new THREE.Color();
  const cWheelIdle = new THREE.Color(0x164e63);
  const cWheelHover = new THREE.Color(0x70dcff).multiplyScalar(1.35);

  return {
    root,
    body,
    spot,
    glowLight,
    discharges,
    update(dt: number, t: number, { charge = 0, thrust = 0.5, power = 1, hover = 1, wheelSpin = 0 }: VehicleUpdateOpts = {}) {
      const h = U.clamp(hover, 0, 1);
      const hoverPow = power * h;

      // Hover plasma & silhouette lightning-aura uniforms
      hoverPlumeMat.uniforms.uTime.value = t;
      hoverPlumeMat.uniforms.uThrust.value = thrust;
      hoverPlumeMat.uniforms.uCharge.value = charge;
      hoverPlumeMat.uniforms.uPower.value = hoverPow;

      lightningAuraMat.uniforms.uTime.value = t;
      lightningAuraMat.uniforms.uCharge.value = charge;
      lightningAuraMat.uniforms.uPower.value = power;

      wheelEmitMat.color.copy(cWheelIdle).lerp(cWheelHover, h);

      for (let i = 0; i < outerPlumes.length; i++) {
        // Articulate wheels smoothly between upright driving (h = 0) and folded hover thrusters (h = 1)
        wheelAsms[i].rotation.x = wheelSides[i] * (Math.PI / 2) * (1 - h);
        wheelAsms[i].rotation.y += wheelSpin * (1 - h);
        wheelPivots[i].position.y = U.lerp(0.40, 0.14, h);

        const fl = 0.88 + Math.sin(t * 34 + i * 1.9) * 0.08 + Math.random() * 0.05;
        const lenScale = (0.72 + thrust * 0.42 + charge * 0.22) * fl * Math.max(0.05, hoverPow);
        outerPlumes[i].scale.set(1, lenScale, 1);
        outerPlumes[i].visible = hoverPow > 0.03;
        const hScale = 0.94 + Math.sin(t * 8 + i * 1.3) * 0.06;
        hoverHalos[i].scale.set(hScale, hScale, 1);
        hoverHalos[i].visible = hoverPow > 0.03;
      }

      hoverHaloMat.opacity = (0.05 + charge * 0.05) * hoverPow;

      // Rear steam vent plumes & glow
      for (let i = 0; i < ventPlumes.length; i++) {
        const fl = 0.82 + Math.sin(t * 38 + i * 2.1) * 0.14 + Math.random() * 0.08;
        ventPlumes[i].scale.y = (0.24 + thrust * 0.68 + charge * 0.28) * fl * power;
      }
      ventPlumeMat.opacity = (0.05 + thrust * 0.08 + charge * 0.08) * power;
      const warmK = U.clamp((thrust - 0.55) / 0.4, 0, 1);
      cVentMix.copy(cFluxBase).lerp(cVentWarm, warmK);
      ventPlumeMat.color.copy(cVentMix).multiplyScalar(0.65 + warmK * 0.45);
      ventGlowMat.color.copy(cVentMix).multiplyScalar((0.52 + thrust * 0.35 + charge * 0.45) * Math.max(0.2, power));

      // Flux emitter bands & central reactor core charge ramp
      if (charge < 0.5) cT.copy(cA).lerp(cB, charge * 2);
      else cT.copy(cB).lerp(cC, (charge - 0.5) * 2);

      fluxBandMat.color
        .copy(cFluxBase)
        .lerp(cB, charge * 0.3)
        .multiplyScalar((0.9 + charge * 0.65 + Math.sin(t * 22) * charge * 0.18) * Math.max(0.25, power));
      fluxCoreMat.color.copy(cT).multiplyScalar((0.92 + charge * 0.95 + Math.sin(t * 28) * charge * 0.25) * Math.max(0.25, power));

      // Subtle wheel-hover micro-lightning
      wheelArcTimer -= dt;
      if (hoverPow > 0.05 && wheelArcTimer <= 0) {
        wheelArcTimer = 0.05;
        let kc = 0;
        const jit = 0.06 + charge * 0.04;
        for (let wi = 0; wi < WHEEL_CENTERS.length; wi++) {
          const wp = WHEEL_CENTERS[wi];
          for (let b = 0; b < 2; b++) {
            const a0 = Math.random() * Math.PI * 2;
            const a1 = a0 + U.rand(0.55, 1.35) * (b % 2 ? 1 : -1);
            const r0 = U.rand(0.26, 0.39);
            const r1 = U.rand(0.26, 0.39);
            _x.set(wp.x + Math.cos(a0) * r0, 0.02 + U.rand(-0.2, 0.02), wp.z + Math.sin(a0) * r0);
            _y.set(wp.x + Math.cos(a1) * r1, 0.02 + U.rand(-0.2, 0.02), wp.z + Math.sin(a1) * r1);
            kc = writeBolt(wheelCyanPos, kc, _x, _y, W_SEGS, jit);
          }
        }
        wheelCyanGeo.setDrawRange(0, kc / 3);
        wheelCyanAttr.needsUpdate = true;
        wheelCyanMat.opacity = (0.16 + Math.random() * 0.12) * hoverPow;
      } else if (hoverPow <= 0.05) {
        wheelCyanGeo.setDrawRange(0, 0);
      }

      underMat.opacity = (0.04 + thrust * 0.04 + charge * 0.04) * hoverPow;
      glowLight.intensity = (3.2 + charge * 11) * power;
      glowLight.color.copy(cT);
      spot.intensity = 380 * power;

      // Pre-ignition hull electrical arcs (>= 74 MPH)
      arcTimer -= dt;
      if (charge > 0.02 && arcTimer <= 0) {
        arcTimer = 0.045;
        const nb = Math.ceil(ARCS * charge);
        let k = 0;
        for (let b = 0; b < nb; b++) {
          _x.set(U.rand(-2.4, 2.5), U.rand(0.24, 1.32), U.rand(-1.02, 1.02));
          _stepOff.set(U.rand(-0.85, 0.85), U.rand(-0.28, 0.46), U.rand(-0.48, 0.48));
          _y.copy(_x).add(_stepOff);
          k = writeBolt(arcPos, k, _x, _y, ASEG, 0.17);
        }
        arcGeo.setDrawRange(0, k / 3);
        arcAttr.needsUpdate = true;
        arcMat.opacity = charge * (Math.random() < 0.8 ? 1 : 0.3);
      } else if (charge <= 0.02) {
        arcGeo.setDrawRange(0, 0);
      }
    },
  };
}

export const vehicle = createInterceptor();
scene.add(vehicle.root);
