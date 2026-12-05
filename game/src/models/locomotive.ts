import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/examples/jsm/geometries/RoundedBoxGeometry.js';
import { scene } from '../render/renderer';
import { TEX } from '../render/textures';

export interface LocomotiveRig {
  root: THREE.Group;
  rail: THREE.Group;
  stackOffsets: readonly [THREE.Vector3, THREE.Vector3];
  setRailOpacity: (opacity: number) => void;
  setBoilerTier: (tier: 0 | 1 | 2 | 3) => void;
  setCosmicContrast: (active: boolean) => void;
  update: (dt: number, speed: number, time?: number) => void;
}

const GRAVITON_VS = /* glsl */ `
  varying vec2 vUv;
  void main() {
    vUv = uv;
    gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
  }`;

const GRAVITON_RAIL_FS = /* glsl */ `
  uniform float uTime;
  uniform float uOpacity;
  uniform vec3 uCoreColor;
  uniform vec3 uFieldColor;
  varying vec2 vUv;
  void main() {
    float endFade = smoothstep(0.0, 0.22, vUv.x) * smoothstep(1.0, 0.78, vUv.x);
    float across = abs(vUv.y - 0.5) * 2.0;
    float core = exp(-across * across * 9.0);
    float halo = exp(-across * across * 2.2);
    float waveA = 0.5 + 0.5 * sin(vUv.x * 26.0 - uTime * 14.0);
    float waveB = 0.5 + 0.5 * sin(vUv.x * 16.0 + uTime * 9.0);
    float pulse = 0.55 + 0.45 * waveA * (0.65 + 0.35 * waveB);
    vec3 col = mix(uFieldColor, uCoreColor, core) * (core * 1.15 + halo * 0.45) * pulse;
    float alpha = endFade * (core * 0.82 + halo * 0.32) * uOpacity;
    gl_FragColor = vec4(col, alpha);
  }`;

const GRAVITON_FIELD_FS = /* glsl */ `
  uniform float uTime;
  uniform float uOpacity;
  uniform vec3 uCoreColor;
  uniform vec3 uFieldColor;
  varying vec2 vUv;
  void main() {
    float endFadeX = smoothstep(0.0, 0.2, vUv.x) * smoothstep(1.0, 0.8, vUv.x);
    float endFadeY = smoothstep(0.0, 0.24, vUv.y) * smoothstep(1.0, 0.76, vUv.y);
    float rings = 0.5 + 0.5 * sin(vUv.x * 34.0 - uTime * 10.0);
    float centerWave = 0.5 + 0.5 * cos((vUv.y - 0.5) * 14.0 + uTime * 6.0);
    float intensity = (0.35 + 0.65 * rings * centerWave);
    vec3 col = mix(uFieldColor, uCoreColor, rings * 0.45) * 0.65 * intensity;
    float alpha = endFadeX * endFadeY * 0.22 * intensity * uOpacity;
    gl_FragColor = vec4(col, alpha);
  }`;

const TIER_FLUX_COLORS = [
  new THREE.Color(0xffb830).multiplyScalar(1.45),
  new THREE.Color(0xfde047).multiplyScalar(1.55),
  new THREE.Color(0xfb923c).multiplyScalar(1.6),
  new THREE.Color(0xff4058).multiplyScalar(1.65),
];

const TIER_JET_COLORS = [
  new THREE.Color(0xff9436).multiplyScalar(1.05),
  new THREE.Color(0xfde047).multiplyScalar(1.1),
  new THREE.Color(0xfb923c).multiplyScalar(1.15),
  new THREE.Color(0xff4560).multiplyScalar(1.15),
];

const PLASMA_BASE_COLOR = new THREE.Color(0x9d7bff).multiplyScalar(1.35);
const _plasmaScratch = new THREE.Color();

/**
 * Victorian-steampunk flying time locomotive built procedurally:
 * sculpted scalloped cowcatcher prow, twin torpedo cylinders, quad headlamps,
 * front Y-shaped Flux Capacitor box, twin parallel smokestacks, copper-coil turret
 * with spinning anemometer, Gothic cab with swept aero-fins & nameplate medallion,
 * ribbed Jules-Verne tender with flared tail-fins, folded hover driving wheels,
 * downward plasma hover jets, and dual negative-graviton energy rails.
 */
export function createLocomotive(): LocomotiveRig {
  const root = new THREE.Group();

  const iron = new THREE.MeshStandardMaterial({
    color: 0x222836,
    metalness: 0.72,
    roughness: 0.34,
    emissive: 0x0e1a2e,
    emissiveIntensity: 0.55,
    envMapIntensity: 1.45,
  });
  const ironDark = new THREE.MeshStandardMaterial({
    color: 0x181d28,
    metalness: 0.62,
    roughness: 0.44,
    envMapIntensity: 1.2,
  });
  const brass = new THREE.MeshStandardMaterial({
    color: 0xe6b856,
    metalness: 0.94,
    roughness: 0.24,
    emissive: 0x3b2808,
    emissiveIntensity: 0.35,
    envMapIntensity: 1.6,
  });
  const copper = new THREE.MeshStandardMaterial({
    color: 0xb83328,
    metalness: 0.45,
    roughness: 0.38,
    emissive: 0x2a0806,
    emissiveIntensity: 0.35,
  });
  const rimSilver = new THREE.MeshStandardMaterial({
    color: 0xd4dde8,
    metalness: 0.92,
    roughness: 0.22,
  });
  const cabGlass = new THREE.MeshPhysicalMaterial({
    color: 0x0b1220,
    metalness: 0.25,
    roughness: 0.1,
    clearcoat: 1,
    transparent: true,
    opacity: 0.85,
  });
  const transomGlass = new THREE.MeshStandardMaterial({
    color: 0x7c3aed,
    emissive: 0x5b21b6,
    emissiveIntensity: 0.75,
    roughness: 0.25,
  });
  const headlampMat = new THREE.MeshBasicMaterial({
    color: new THREE.Color(0xfff3d6).multiplyScalar(1.75),
    toneMapped: false,
  });
  const fluxCoreMat = new THREE.MeshBasicMaterial({
    color: TIER_FLUX_COLORS[0].clone(),
    toneMapped: false,
  });
  const sidePlasmaMat = new THREE.MeshBasicMaterial({
    color: PLASMA_BASE_COLOR.clone(),
    toneMapped: false,
  });
  const hoverJetMat = new THREE.MeshBasicMaterial({
    color: TIER_JET_COLORS[0].clone(),
    transparent: true,
    opacity: 0,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
    toneMapped: false,
  });
  const badgeMat = new THREE.MeshStandardMaterial({
    map: TEX.trainBadge,
    roughness: 0.35,
    metalness: 0.4,
    emissive: 0x3b120c,
    emissiveIntensity: 0.35,
    transparent: true,
  });

  const add = (
    geo: THREE.BufferGeometry,
    mat: THREE.Material,
    x: number,
    y: number,
    z: number,
    rx = 0,
    ry = 0,
    rz = 0
  ): THREE.Mesh => {
    const m = new THREE.Mesh(geo, mat);
    m.position.set(x, y, z);
    m.rotation.set(rx, ry, rz);
    root.add(m);
    return m;
  };

  // =========================================================================
  // 1. FRONT PROW, SCALLOPED COWCATCHER, TORPEDO CYLINDERS & QUAD HEADLAMPS
  // =========================================================================
  const prowShape = new THREE.Shape();
  prowShape.moveTo(4.0, 0.56);
  prowShape.lineTo(6.35, 0.56);
  prowShape.lineTo(6.15, 0.76);
  prowShape.quadraticCurveTo(5.78, 0.92, 5.56, 1.18);
  prowShape.quadraticCurveTo(5.26, 1.32, 5.04, 1.66);
  prowShape.quadraticCurveTo(4.72, 1.80, 4.46, 2.22);
  prowShape.lineTo(4.0, 2.28);
  prowShape.closePath();
  const prowGeo = new THREE.ExtrudeGeometry(prowShape, {
    depth: 0.1,
    bevelEnabled: true,
    bevelThickness: 0.025,
    bevelSize: 0.02,
    bevelSegments: 2,
  });
  prowGeo.translate(0, 0, -0.05);
  [-1, 1].forEach((sd) => {
    add(prowGeo, iron, 0, 0, sd * 0.96);
    // Brass diagonal trim strip along cowcatcher spine
    add(new THREE.BoxGeometry(2.55, 0.07, 0.08), brass, 5.15, 1.38, sd * 0.97, 0, 0, -0.62);
  });

  // Lower & upper prow bumper beams + 7 angled cowcatcher grate bars
  add(new RoundedBoxGeometry(2.45, 0.24, 2.18, 2, 0.04), iron, 5.15, 0.62, 0);
  add(new THREE.BoxGeometry(2.48, 0.06, 2.22), brass, 5.15, 0.74, 0);
  const grateBarGeo = new THREE.CylinderGeometry(0.032, 0.032, 1.62, 8);
  for (let i = -3; i <= 3; i++) {
    add(grateBarGeo, ironDark, 5.12, 1.25, i * 0.26, 0, 0, -0.78);
  }
  // Front deck + brass handrails
  add(new RoundedBoxGeometry(1.1, 0.2, 2.2, 2, 0.04), iron, 4.35, 1.24, 0);
  [-1, 1].forEach((sd) => {
    add(new THREE.CylinderGeometry(0.025, 0.025, 1.35, 8), brass, 4.48, 2.02, sd * 0.88, 0, 0, -0.45);
  });

  // Twin torpedo-nosed side steam cylinders (z = ±1.28, y = 1.05)
  const torpedoBodyGeo = new THREE.CylinderGeometry(0.42, 0.42, 1.25, 20);
  const torpedoConeGeo = new THREE.ConeGeometry(0.42, 1.05, 20);
  const torpedoBandGeo = new THREE.CylinderGeometry(0.44, 0.44, 0.07, 20);
  [-1, 1].forEach((sd) => {
    add(torpedoBodyGeo, iron, 3.55, 1.05, sd * 1.28, 0, 0, Math.PI / 2);
    add(torpedoConeGeo, iron, 4.7, 1.05, sd * 1.28, 0, 0, -Math.PI / 2);
    add(torpedoBandGeo, brass, 3.05, 1.05, sd * 1.28, 0, 0, Math.PI / 2);
    add(torpedoBandGeo, brass, 4.14, 1.05, sd * 1.28, 0, 0, Math.PI / 2);
  });

  // Quad front headlamps (2 dual bronze-trimmed housings flanking the nose)
  const lampHousingGeo = new RoundedBoxGeometry(0.54, 0.48, 0.72, 2, 0.05);
  const lampLensGeo = new THREE.CylinderGeometry(0.14, 0.14, 0.08, 16);
  const lampRingGeo = new THREE.TorusGeometry(0.15, 0.028, 8, 18);
  [-1, 1].forEach((sd) => {
    add(lampHousingGeo, copper, 4.28, 1.72, sd * 1.15);
    [-0.17, 0.17].forEach((zOff) => {
      const lz = sd * 1.15 + zOff;
      add(lampLensGeo, headlampMat, 4.56, 1.72, lz, 0, 0, Math.PI / 2);
      add(lampRingGeo, brass, 4.58, 1.72, lz, 0, Math.PI / 2, 0);
    });
    const flare = new THREE.Sprite(
      new THREE.SpriteMaterial({
        map: TEX.soft,
        color: new THREE.Color(0xfff1cc).multiplyScalar(1.35),
        blending: THREE.AdditiveBlending,
        transparent: true,
        opacity: 0.35,
        depthWrite: false,
        toneMapped: false,
      })
    );
    flare.position.set(4.72, 1.72, sd * 1.15);
    flare.scale.setScalar(0.95);
    root.add(flare);
  });

  // =========================================================================
  // 2. SMOKEBOX, UPPER DRUMS, Y-FLUX BOX & TWIN PARALLEL SMOKESTACKS
  // =========================================================================
  // Main smokebox + beveled front door + V-19 front medallion
  add(new THREE.CylinderGeometry(1.02, 1.02, 1.5, 24), iron, 3.45, 2.25, 0, 0, 0, Math.PI / 2);
  add(new THREE.CylinderGeometry(0.86, 1.02, 0.24, 24), ironDark, 4.3, 2.25, 0, 0, 0, -Math.PI / 2);
  add(new THREE.TorusGeometry(1.01, 0.045, 8, 28), brass, 4.18, 2.25, 0, 0, Math.PI / 2, 0);
  add(new THREE.CylinderGeometry(0.32, 0.32, 0.08, 16), badgeMat, 4.44, 2.25, 0, 0, 0, Math.PI / 2);

  // Twin upper cylindrical air drums flanking the front boiler
  const upperDrumGeo = new THREE.CylinderGeometry(0.42, 0.42, 1.45, 18);
  const upperRingGeo = new THREE.TorusGeometry(0.42, 0.04, 8, 20);
  [-1, 1].forEach((sd) => {
    add(upperDrumGeo, iron, 3.05, 3.25, sd * 1.02, 0, 0, Math.PI / 2);
    add(upperRingGeo, brass, 3.77, 3.25, sd * 1.02, 0, Math.PI / 2, 0);
    add(upperRingGeo, brass, 2.33, 3.25, sd * 1.02, 0, Math.PI / 2, 0);
  });

  // Central front Y-Flux Capacitor box above smokebox
  add(new RoundedBoxGeometry(0.48, 0.78, 0.72, 2, 0.04), brass, 3.92, 3.45, 0);
  add(new THREE.BoxGeometry(0.14, 0.62, 0.56), ironDark, 4.12, 3.45, 0);
  const fluxArmGeo = new THREE.BoxGeometry(0.08, 0.34, 0.075);
  add(fluxArmGeo, fluxCoreMat, 4.18, 3.31, 0); // Lower stem of Y
  add(fluxArmGeo, fluxCoreMat, 4.18, 3.55, 0.12, 0.62, 0, 0); // Right arm of Y
  add(fluxArmGeo, fluxCoreMat, 4.18, 3.55, -0.12, -0.62, 0, 0); // Left arm of Y
  const fluxSpriteMat = new THREE.SpriteMaterial({
    map: TEX.soft,
    color: TIER_FLUX_COLORS[0].clone(),
    blending: THREE.AdditiveBlending,
    transparent: true,
    opacity: 0.38,
    depthWrite: false,
    toneMapped: false,
  });
  const fluxSprite = new THREE.Sprite(fluxSpriteMat);
  fluxSprite.position.set(4.32, 3.48, 0);
  fluxSprite.scale.setScalar(0.95);
  root.add(fluxSprite);

  // Twin tall parallel smokestacks (x = 3.1, z = ±0.42)
  const stackShaftGeo = new THREE.CylinderGeometry(0.24, 0.3, 1.85, 16);
  const stackCrownGeo = new THREE.CylinderGeometry(0.36, 0.24, 0.32, 16);
  const stackBandGeo = new THREE.TorusGeometry(0.27, 0.035, 8, 18);
  const stackTipRingGeo = new THREE.TorusGeometry(0.35, 0.032, 8, 18);
  [-1, 1].forEach((sd) => {
    add(stackShaftGeo, iron, 3.1, 4.12, sd * 0.42);
    add(stackCrownGeo, ironDark, 3.1, 5.15, sd * 0.42);
    add(stackBandGeo, brass, 3.1, 4.25, sd * 0.42, Math.PI / 2, 0, 0);
    add(stackTipRingGeo, brass, 3.1, 5.3, sd * 0.42, Math.PI / 2, 0, 0);
    add(new THREE.TorusGeometry(0.26, 0.03, 6, 16), fluxCoreMat, 3.1, 3.45, sd * 0.42, Math.PI / 2, 0, 0);
  });
  const stackOffsets: readonly [THREE.Vector3, THREE.Vector3] = [
    new THREE.Vector3(3.1, 5.35, -0.42),
    new THREE.Vector3(3.1, 5.35, 0.42),
  ];

  // =========================================================================
  // 3. MID-BOILER, STEAM DOME, COPPER-COIL FLUX TURRET & VIOLET PLASMA RAILS
  // =========================================================================
  add(new THREE.CylinderGeometry(0.96, 0.96, 4.4, 24), iron, 0.6, 2.25, 0, 0, 0, Math.PI / 2);
  const boilerStrapGeo = new THREE.CylinderGeometry(0.99, 0.99, 0.08, 24);
  [2.5, 1.5, 0.3, -0.9].forEach((x) => {
    add(boilerStrapGeo, brass, x, 2.25, 0, 0, 0, Math.PI / 2);
  });

  // Main chassis frame + running boards + electric violet-cyan side plasma strips
  add(new RoundedBoxGeometry(8.5, 0.44, 1.82, 2, 0.05), ironDark, 0.1, 1.18, 0);
  [-1, 1].forEach((sd) => {
    add(new THREE.BoxGeometry(5.8, 0.12, 0.36), iron, 0.3, 1.44, sd * 1.12);
    add(new THREE.BoxGeometry(5.82, 0.04, 0.06), brass, 0.3, 1.5, sd * 1.29);
    add(new THREE.BoxGeometry(4.4, 0.045, 0.06), copper, 0.3, 1.38, sd * 1.29);
    // Glowing electric-violet plasma conduits along boiler flanks
    add(new THREE.BoxGeometry(3.2, 0.09, 0.07), sidePlasmaMat, 0.4, 1.62, sd * 1.06);
    add(new THREE.BoxGeometry(2.6, 0.055, 0.055), sidePlasmaMat, 0.5, 1.78, sd * 1.03);
    const sideGlow = new THREE.Sprite(
      new THREE.SpriteMaterial({
        map: TEX.soft,
        color: PLASMA_BASE_COLOR.clone(),
        blending: THREE.AdditiveBlending,
        transparent: true,
        opacity: 0.18,
        depthWrite: false,
        toneMapped: false,
      })
    );
    sideGlow.position.set(0.4, 1.66, sd * 1.22);
    sideGlow.scale.set(1.6, 0.55, 1);
    root.add(sideGlow);
  });

  // Top gyro mast + steam dome + tall copper-coil flux turret with spinning anemometer
  add(new THREE.CylinderGeometry(0.06, 0.08, 0.85, 10), brass, 1.9, 3.55, 0);
  add(new THREE.BoxGeometry(0.1, 0.06, 0.72), brass, 1.9, 3.94, 0);

  add(new THREE.CylinderGeometry(0.36, 0.44, 0.62, 16), iron, 0.95, 3.38, 0);
  add(new THREE.SphereGeometry(0.36, 16, 10, 0, Math.PI * 2, 0, Math.PI / 2), brass, 0.95, 3.69, 0);

  // Copper-coil flux turret (x = -0.35)
  add(new THREE.CylinderGeometry(0.46, 0.52, 1.15, 18), ironDark, -0.35, 3.55, 0);
  add(new THREE.CylinderGeometry(0.34, 0.34, 0.82, 16), fluxCoreMat, -0.35, 3.58, 0);
  const coilRingGeo = new THREE.TorusGeometry(0.5, 0.055, 8, 22);
  for (let i = 0; i < 5; i++) {
    add(coilRingGeo, i % 2 === 0 ? brass : copper, -0.35, 3.22 + i * 0.19, 0, Math.PI / 2, 0, 0);
  }
  const anemometer = new THREE.Group();
  anemometer.position.set(-0.35, 4.35, 0);
  const mastRod = new THREE.Mesh(new THREE.CylinderGeometry(0.04, 0.04, 0.45, 8), brass);
  mastRod.position.y = -0.15;
  anemometer.add(mastRod);
  for (let i = 0; i < 3; i++) {
    const a = (i / 3) * Math.PI * 2;
    const arm = new THREE.Mesh(new THREE.BoxGeometry(0.55, 0.03, 0.03), brass);
    arm.position.set(Math.cos(a) * 0.25, 0.06, Math.sin(a) * 0.25);
    arm.rotation.y = -a;
    const cup = new THREE.Mesh(new THREE.SphereGeometry(0.08, 10, 8), brass);
    cup.position.set(Math.cos(a) * 0.52, 0.06, Math.sin(a) * 0.52);
    anemometer.add(arm, cup);
  }
  root.add(anemometer);

  // =========================================================================
  // 4. VICTORIAN GOTHIC CAB, SWEPT AERO-FINS & MEDALLION
  // =========================================================================
  add(new RoundedBoxGeometry(2.25, 2.35, 2.34, 2, 0.04), iron, -2.65, 2.55, 0);
  add(new RoundedBoxGeometry(2.55, 0.14, 2.58, 2, 0.04), ironDark, -2.65, 3.76, 0);
  add(new THREE.BoxGeometry(2.58, 0.05, 2.6), brass, -2.65, 3.82, 0);

  // Glazed side windows + purple Gothic transoms + brass mullions + V-19 medallions
  [-1, 1].forEach((sd) => {
    add(new THREE.BoxGeometry(1.72, 0.88, 0.06), cabGlass, -2.65, 2.82, sd * 1.16);
    add(new THREE.BoxGeometry(1.72, 0.2, 0.07), transomGlass, -2.65, 3.36, sd * 1.16);
    for (let m = -2; m <= 2; m++) {
      add(new THREE.BoxGeometry(0.04, 1.06, 0.08), brass, -2.65 + m * 0.41, 2.9, sd * 1.17);
    }
    // Firebox glow grate beneath cab
    add(new THREE.BoxGeometry(1.1, 0.26, 0.08), fluxCoreMat, -2.65, 1.32, sd * 1.05);
    // Oval/octagonal V-19 medallion plaque
    add(new THREE.BoxGeometry(0.95, 0.48, 0.05), badgeMat, -2.65, 1.82, sd * 1.19);
  });

  // Swept Victorian fan aero-fins rising from cab roof
  const cabFinShape = new THREE.Shape();
  cabFinShape.moveTo(0, 0);
  cabFinShape.lineTo(1.25, 0);
  cabFinShape.quadraticCurveTo(0.85, 0.72, 0.05, 1.15);
  cabFinShape.lineTo(-0.38, 0.96);
  cabFinShape.closePath();
  const cabFinGeo = new THREE.ExtrudeGeometry(cabFinShape, {
    depth: 0.06,
    bevelEnabled: true,
    bevelThickness: 0.015,
    bevelSize: 0.015,
    bevelSegments: 2,
  });
  cabFinGeo.translate(0, 0, -0.03);
  [-1, 1].forEach((sd) => {
    add(cabFinGeo, ironDark, -2.8, 3.8, sd * 0.96, sd * -0.18, 0, 0);
    add(new THREE.BoxGeometry(1.25, 0.045, 0.09), brass, -2.38, 4.34, sd * 1.05, sd * -0.18, 0, -0.78);
  });

  // =========================================================================
  // 5. RIBBED JULES-VERNE TENDER & FLARED GOTHIC TAIL-FINS
  // =========================================================================
  add(new RoundedBoxGeometry(3.0, 0.88, 2.26, 2, 0.04), ironDark, -5.4, 1.38, 0);
  [-1, 1].forEach((sd) => {
    add(new THREE.BoxGeometry(2.85, 0.05, 0.05), brass, -5.4, 1.82, sd * 1.14);
    add(new THREE.BoxGeometry(2.85, 0.05, 0.05), copper, -5.4, 1.18, sd * 1.14);
    add(new THREE.BoxGeometry(0.65, 0.14, 0.06), sidePlasmaMat, -6.15, 1.48, sd * 1.14);
  });

  // Ribbed cylindrical tender barrel + front/rear conical end caps + 12 cooling pipes
  add(new THREE.CylinderGeometry(1.0, 1.0, 2.0, 24), iron, -5.25, 2.52, 0, 0, 0, Math.PI / 2);
  add(new THREE.CylinderGeometry(0.68, 1.0, 0.48, 24), ironDark, -4.02, 2.52, 0, 0, 0, -Math.PI / 2);
  add(new THREE.CylinderGeometry(0.62, 1.0, 0.56, 24), ironDark, -6.52, 2.52, 0, 0, 0, Math.PI / 2);
  [-4.35, -5.25, -6.15].forEach((x) => {
    add(new THREE.TorusGeometry(1.02, 0.04, 8, 26), brass, x, 2.52, 0, 0, Math.PI / 2, 0);
  });
  const pipeGeo = new THREE.CylinderGeometry(0.045, 0.045, 2.18, 8);
  for (let i = 0; i < 12; i++) {
    const a = -Math.PI * 0.3 + (i / 11) * (Math.PI * 1.6);
    const py = 2.52 + Math.sin(a) * 1.05;
    const pz = Math.cos(a) * 1.05;
    if (py > 1.82) add(pipeGeo, copper, -5.25, py, pz, 0, 0, Math.PI / 2);
  }

  // Flared Gothic rear tail-fins framing the stern
  const tailFinShape = new THREE.Shape();
  tailFinShape.moveTo(0, 0);
  tailFinShape.lineTo(1.15, 0);
  tailFinShape.lineTo(1.35, 1.45);
  tailFinShape.quadraticCurveTo(0.45, 1.85, -0.32, 1.72);
  tailFinShape.closePath();
  const tailFinGeo = new THREE.ExtrudeGeometry(tailFinShape, {
    depth: 0.07,
    bevelEnabled: true,
    bevelThickness: 0.015,
    bevelSize: 0.015,
    bevelSegments: 2,
  });
  tailFinGeo.translate(0, 0, -0.035);
  [-1, 1].forEach((sd) => {
    add(tailFinGeo, ironDark, -6.95, 2.15, sd * 0.96, sd * 0.16, 0, 0);
    add(new THREE.BoxGeometry(0.06, 1.65, 0.09), brass, -6.68, 3.05, sd * 1.1, sd * 0.16, 0, 0.25);
  });

  // =========================================================================
  // 6. FOLDED HOVER DRIVING WHEELS, TUCKED BOGIES & DOWNWARD PLASMA JETS
  // =========================================================================
  const hoverWheels: THREE.Group[] = [];
  const wheelTireGeo = new THREE.CylinderGeometry(0.78, 0.78, 0.16, 24);
  const wheelRimGeo = new THREE.TorusGeometry(0.78, 0.045, 8, 24);
  const wheelHubGeo = new THREE.CylinderGeometry(0.24, 0.24, 0.2, 14);
  const wheelSpokeGeo = new THREE.BoxGeometry(1.42, 0.06, 0.06);

  const hoverJets: THREE.Mesh[] = [];
  const jetConeGeo = new THREE.ConeGeometry(0.24, 1.25, 14, 1, true);
  const jetPoolGeo = new THREE.RingGeometry(0.08, 0.36, 20);

  [-1, 1].forEach((sd) => {
    [1.3, -0.3, -1.9].forEach((wx) => {
      // Folded horizontal driving wheel (axis vertical Y)
      const wg = new THREE.Group();
      wg.position.set(wx, 0.34, sd * 0.92);
      wg.add(new THREE.Mesh(wheelTireGeo, ironDark));
      const rim = new THREE.Mesh(wheelRimGeo, rimSilver);
      rim.rotation.x = Math.PI / 2;
      wg.add(rim);
      wg.add(new THREE.Mesh(wheelHubGeo, copper));
      for (let s = 0; s < 3; s++) {
        const sp = new THREE.Mesh(wheelSpokeGeo, brass);
        sp.rotation.y = (s / 3) * Math.PI;
        wg.add(sp);
      }
      root.add(wg);
      hoverWheels.push(wg);

      // Fiery downward plasma hover thruster plume reaching down to rail (-1.22)
      const jet = new THREE.Mesh(jetConeGeo, hoverJetMat);
      jet.position.set(wx, -0.45, sd * 0.98);
      jet.rotation.x = Math.PI;
      root.add(jet);
      hoverJets.push(jet);

      const pool = new THREE.Mesh(jetPoolGeo, hoverJetMat);
      pool.rotation.x = -Math.PI / 2;
      pool.position.set(wx, -1.19, sd * 0.98);
      root.add(pool);
      hoverJets.push(pool);
    });

    // Tucked small bogie wheels under bow & tender
    const bogieGeo = new THREE.CylinderGeometry(0.38, 0.38, 0.12, 16);
    const bogieRimGeo = new THREE.TorusGeometry(0.38, 0.03, 6, 16);
    [3.8, 2.8, -4.5, -5.3, -6.1].forEach((bx) => {
      add(bogieGeo, ironDark, bx, 0.44, sd * 0.86, Math.PI / 2, 0, 0);
      add(bogieRimGeo, rimSilver, bx, 0.44, sd * 0.92);
    });
  });

  // Tender rear center hover jet
  const rearJet = new THREE.Mesh(jetConeGeo, hoverJetMat);
  rearJet.position.set(-5.3, -0.45, 0);
  rearJet.rotation.x = Math.PI;
  root.add(rearJet);
  hoverJets.push(rearJet);

  // =========================================================================
  // 7. DUAL NEGATIVE-GRAVITON ENERGY RAILS (attached to root at y = -1.22)
  // =========================================================================
  const rail = new THREE.Group();
  rail.position.y = -1.22;
  const railUniforms = {
    uTime: { value: 0 },
    uOpacity: { value: 0 },
    uCoreColor: { value: new THREE.Color(0x72f2ff).multiplyScalar(0.95) },
    uFieldColor: { value: new THREE.Color(0x9b5cff).multiplyScalar(1.05) },
  };
  const railShaderMat = new THREE.ShaderMaterial({
    uniforms: railUniforms,
    vertexShader: GRAVITON_VS,
    fragmentShader: GRAVITON_RAIL_FS,
    transparent: true,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
    side: THREE.DoubleSide,
    toneMapped: false,
  });
  const fieldShaderMat = new THREE.ShaderMaterial({
    uniforms: railUniforms,
    vertexShader: GRAVITON_VS,
    fragmentShader: GRAVITON_FIELD_FS,
    transparent: true,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
    side: THREE.DoubleSide,
    toneMapped: false,
  });
  const emitterMat = new THREE.MeshBasicMaterial({
    color: new THREE.Color(0x9b5cff).multiplyScalar(1.15),
    transparent: true,
    opacity: 0,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
    toneMapped: false,
  });

  const railGeoH = new THREE.PlaneGeometry(22, 0.34);
  const railGeoV = new THREE.PlaneGeometry(22, 0.22);
  [-1.0, 1.0].forEach((zOff) => {
    const hBeam = new THREE.Mesh(railGeoH, railShaderMat);
    hBeam.rotation.x = -Math.PI / 2;
    hBeam.position.set(-0.3, 0, zOff);
    const vBeam = new THREE.Mesh(railGeoV, railShaderMat);
    vBeam.position.set(-0.3, 0, zOff);
    rail.add(hBeam, vBeam);
  });

  const fieldPlane = new THREE.Mesh(new THREE.PlaneGeometry(18, 2.02), fieldShaderMat);
  fieldPlane.rotation.x = -Math.PI / 2;
  fieldPlane.position.set(-0.3, 0.01, 0);
  rail.add(fieldPlane);

  const emitterRings: THREE.Mesh[] = [];
  const emitterGeo = new THREE.TorusGeometry(0.48, 0.055, 8, 22);
  [3.0, 0.5, -2.2, -5.3].forEach((xOff) => {
    const ring = new THREE.Mesh(emitterGeo, emitterMat);
    ring.rotation.x = Math.PI / 2;
    ring.position.set(xOff, 0.04, 0);
    rail.add(ring);
    emitterRings.push(ring);
  });

  root.add(rail);

  root.traverse((o) => {
    if (o instanceof THREE.Mesh && o.parent !== rail && o.material !== hoverJetMat) {
      o.castShadow = true;
    }
  });
  root.visible = false;

  return {
    root,
    rail,
    stackOffsets,
    setRailOpacity(opacity: number) {
      railUniforms.uOpacity.value = opacity;
      emitterMat.opacity = opacity * 0.42;
      hoverJetMat.opacity = opacity * 0.34;
      rail.visible = opacity > 0.005;
      for (let i = 0; i < hoverJets.length; i++) {
        hoverJets[i].visible = opacity > 0.005;
      }
    },
    setBoilerTier(tier: 0 | 1 | 2 | 3) {
      fluxCoreMat.color.copy(TIER_FLUX_COLORS[tier]);
      fluxSpriteMat.color.copy(TIER_FLUX_COLORS[tier]);
      hoverJetMat.color.copy(TIER_JET_COLORS[tier]);
    },
    setCosmicContrast(active: boolean) {
      iron.emissive.setHex(active ? 0x162844 : 0x0e1a2e);
      iron.emissiveIntensity = active ? 0.72 : 0.55;
      brass.emissiveIntensity = active ? 0.5 : 0.35;
    },
    update(dt: number, speed: number, time = 0) {
      const spin = (speed * dt) / 0.78;
      for (let i = 0; i < hoverWheels.length; i++) {
        hoverWheels[i].rotation.y -= spin * (i % 2 === 0 ? 1 : -1);
      }
      anemometer.rotation.y += dt * 4.8;
      railUniforms.uTime.value = time;
      const plasmaPulse = 0.78 + Math.sin(time * 8.5) * 0.22;
      _plasmaScratch.copy(PLASMA_BASE_COLOR).multiplyScalar(plasmaPulse);
      sidePlasmaMat.color.copy(_plasmaScratch);

      for (let i = 0; i < emitterRings.length; i++) {
        const pulse = 1 + Math.sin(time * 12 + i * 1.1) * 0.14;
        emitterRings[i].scale.setScalar(pulse);
      }
      for (let i = 0; i < hoverJets.length; i++) {
        const flicker = 0.88 + Math.sin(time * 28 + i * 2.1) * 0.14;
        hoverJets[i].scale.set(1, flicker, 1);
      }
    },
  };
}

export const loco = createLocomotive();
scene.add(loco.root);
