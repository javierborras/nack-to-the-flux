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

export interface VehicleUpdateOpts {
  charge?: number;
  thrust?: number;
  power?: number;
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
 * Retro-industrial 1980s Italian wedge-coupe interceptor built procedurally:
 * brushed stainless ExtrudeGeometry body, 5-slat rear louver, 4 folded hover wheels
 * with anti-gravity cyan/yellow neon rings, orbiting protons/negatrons, and micro-lightning,
 * orange/black braided wheel-arch conduits, front HDR cyan bar + grille badge,
 * rear micro-reactor + dynamic plate, and 2 fixed lights.
 */
export function createInterceptor(): VehicleRig {
  const root = new THREE.Group(); // Oriented via lookAt (+Z forward)
  const body = new THREE.Group(); // Modeled with +X forward
  body.rotation.y = -Math.PI / 2;
  root.add(body);

  const stainless = new THREE.MeshStandardMaterial({
    color: 0xdce3ec,
    map: TEX.brushed,
    metalness: 0.9,
    roughness: 0.2,
    envMapIntensity: 1.35,
  });
  const trim = new THREE.MeshStandardMaterial({
    color: 0x0b0e14,
    metalness: 0.45,
    roughness: 0.58,
  });
  const glass = new THREE.MeshPhysicalMaterial({
    color: 0x07111d,
    metalness: 0.2,
    roughness: 0.04,
    clearcoat: 1,
    transparent: true,
    opacity: 0.84,
    envMapIntensity: 1.6,
  });
  const orangeConduit = new THREE.MeshStandardMaterial({
    color: 0xf97316,
    metalness: 0.25,
    roughness: 0.42,
  });
  const reactorWhite = new THREE.MeshStandardMaterial({
    color: 0xf8fafc,
    metalness: 0.2,
    roughness: 0.24,
  });
  const reactorRed = new THREE.MeshStandardMaterial({
    color: 0xdc2626,
    metalness: 0.3,
    roughness: 0.35,
  });
  const tireMat = new THREE.MeshStandardMaterial({ color: 0x090d16, roughness: 0.85 });
  const rimMat = new THREE.MeshStandardMaterial({ color: 0x9aa4b2, metalness: 0.9, roughness: 0.2 });

  const cyanGlow = emissive(0x5fd4ff, 3.2);
  const whiteGlow = emissive(0xe8f6ff, 5.5);
  const redGlow = emissive(0xff2a3a, 4.0);
  const amberGlow = emissive(0xf59e0b, 3.0);

  // Main wedge chassis via ExtrudeGeometry with bevel
  const wedgeShape = new THREE.Shape();
  wedgeShape.moveTo(-2.45, 0.22);
  wedgeShape.lineTo(2.34, 0.22);
  wedgeShape.quadraticCurveTo(2.68, 0.25, 2.64, 0.44);
  wedgeShape.lineTo(2.15, 0.62);
  wedgeShape.lineTo(0.88, 0.82);
  wedgeShape.lineTo(-1.55, 0.88);
  wedgeShape.quadraticCurveTo(-2.34, 0.90, -2.48, 0.72);
  wedgeShape.lineTo(-2.50, 0.34);
  wedgeShape.quadraticCurveTo(-2.50, 0.22, -2.45, 0.22);
  const bodyGeo = new THREE.ExtrudeGeometry(wedgeShape, {
    depth: 1.88,
    bevelEnabled: true,
    bevelThickness: 0.1,
    bevelSize: 0.08,
    bevelSegments: 3,
    curveSegments: 12,
  });
  bodyGeo.translate(0, 0, -0.94);
  const shell = new THREE.Mesh(bodyGeo, stainless);
  body.add(shell);

  // Lower dark rocker skirt
  const skirt = new THREE.Mesh(new RoundedBoxGeometry(4.9, 0.16, 2.04, 2, 0.04), trim);
  skirt.position.set(-0.02, 0.22, 0);
  body.add(skirt);

  // Wedge cabin glass + gullwing roof
  const cabShape = new THREE.Shape();
  cabShape.moveTo(0.95, 0.80);
  cabShape.lineTo(0.05, 1.24);
  cabShape.quadraticCurveTo(-0.15, 1.30, -0.45, 1.30);
  cabShape.lineTo(-1.05, 1.25);
  cabShape.quadraticCurveTo(-1.55, 1.12, -1.96, 0.88);
  cabShape.lineTo(0.95, 0.80);
  const cabGeo = new THREE.ExtrudeGeometry(cabShape, {
    depth: 1.38,
    bevelEnabled: true,
    bevelThickness: 0.07,
    bevelSize: 0.06,
    bevelSegments: 3,
    curveSegments: 10,
  });
  cabGeo.translate(0, 0, -0.69);
  body.add(new THREE.Mesh(cabGeo, glass));

  const roof = new THREE.Mesh(new RoundedBoxGeometry(1.18, 0.05, 1.22, 2, 0.02), stainless);
  roof.position.set(-0.52, 1.36, 0);
  body.add(roof);

  // Stepped black rear louver of 5 horizontal slats over rear window
  for (let i = 0; i < 5; i++) {
    const slat = new THREE.Mesh(new THREE.BoxGeometry(0.28, 0.045, 1.44), trim);
    slat.position.set(-1.12 - i * 0.26, 1.20 - i * 0.075, 0);
    slat.rotation.z = -0.22;
    body.add(slat);
  }

  // Braided orange and black conduits over wheel arches + side flux rails
  [-1, 1].forEach((side) => {
    // Side propulsion pod
    const pod = new THREE.Mesh(new THREE.CapsuleGeometry(0.22, 2.5, 6, 16), stainless);
    pod.rotation.z = Math.PI / 2;
    pod.position.set(-0.35, 0.36, side * 1.14);
    body.add(pod);

    const intake = new THREE.Mesh(new THREE.TorusGeometry(0.18, 0.045, 8, 20), trim);
    intake.rotation.y = Math.PI / 2;
    intake.position.set(1.1, 0.36, side * 1.14);
    body.add(intake);

    const nozzleRing = new THREE.Mesh(new THREE.TorusGeometry(0.18, 0.04, 8, 22), cyanGlow);
    nozzleRing.rotation.y = Math.PI / 2;
    nozzleRing.position.set(-1.8, 0.36, side * 1.14);
    body.add(nozzleRing);

    const strip = new THREE.Mesh(new THREE.BoxGeometry(3.8, 0.028, 0.024), cyanGlow);
    strip.position.set(0.05, 0.52, side * 1.045);
    body.add(strip);

    // Orange & black braided conduits arcing over front & rear wheel wells
    const frontOrange = new THREE.Mesh(
      new THREE.TorusGeometry(0.56, 0.028, 8, 22, Math.PI * 0.85),
      orangeConduit
    );
    frontOrange.position.set(1.52, 0.34, side * 1.05);
    frontOrange.rotation.z = 0.2;
    body.add(frontOrange);

    const frontBlack = new THREE.Mesh(
      new THREE.TorusGeometry(0.61, 0.022, 8, 22, Math.PI * 0.85),
      trim
    );
    frontBlack.position.set(1.52, 0.34, side * 1.06);
    frontBlack.rotation.z = 0.2;
    body.add(frontBlack);

    const rearTubeCurve = new THREE.CatmullRomCurve3([
      new THREE.Vector3(-1.05, 0.42, side * 1.03),
      new THREE.Vector3(-1.45, 0.78, side * 1.06),
      new THREE.Vector3(-1.88, 0.62, side * 1.03),
    ]);
    const rearOrange = new THREE.Mesh(new THREE.TubeGeometry(rearTubeCurve, 14, 0.026, 8, false), orangeConduit);
    body.add(rearOrange);

    const mirror = new THREE.Mesh(new RoundedBoxGeometry(0.2, 0.1, 0.2, 2, 0.03), trim);
    mirror.position.set(0.72, 0.98, side * 0.82);
    body.add(mirror);
  });

  // 4 horizontally folded hover wheels with anti-gravity cyan/yellow neon rings,
  // orbiting protons (yellow) & negatrons (cyan), soft halo, and crackling micro-lightning
  const WHEEL_CENTERS = [
    { x: 1.52, z: 1.08 },
    { x: 1.52, z: -1.08 },
    { x: -1.52, z: 1.08 },
    { x: -1.52, z: -1.08 },
  ] as const;

  const hoverCyanRingMat = new THREE.MeshBasicMaterial({
    color: new THREE.Color(0x5fd4ff).multiplyScalar(3.2),
    transparent: true,
    opacity: 0.78,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
    toneMapped: false,
  });
  const hoverYellowRingMat = new THREE.MeshBasicMaterial({
    color: new THREE.Color(0xffe44d).multiplyScalar(3.0),
    transparent: true,
    opacity: 0.74,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
    toneMapped: false,
  });
  const hoverHaloMat = new THREE.MeshBasicMaterial({
    map: TEX.soft,
    color: new THREE.Color(0x7be8ff).lerp(new THREE.Color(0xffe44d), 0.32).multiplyScalar(1.9),
    transparent: true,
    opacity: 0.52,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
    side: THREE.DoubleSide,
    toneMapped: false,
  });
  const protonMat = new THREE.MeshBasicMaterial({
    color: new THREE.Color(0xffee58).multiplyScalar(3.8),
    transparent: true,
    opacity: 0.95,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
    toneMapped: false,
  });
  const negatronMat = new THREE.MeshBasicMaterial({
    color: new THREE.Color(0x4de8ff).multiplyScalar(3.8),
    transparent: true,
    opacity: 0.95,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
    toneMapped: false,
  });

  const cyanRingGeo = new THREE.TorusGeometry(0.49, 0.032, 10, 32);
  const yellowRingGeo = new THREE.TorusGeometry(0.35, 0.025, 10, 28);
  const haloPlaneGeo = new THREE.PlaneGeometry(1.35, 1.35);
  const particleGeo = new THREE.SphereGeometry(0.044, 8, 8);

  const hoverCyanRings: THREE.Mesh[] = [];
  const hoverYellowRings: THREE.Mesh[] = [];
  const hoverHalos: THREE.Mesh[] = [];
  const hoverParticles: Array<{
    mesh: THREE.Mesh;
    wheelIdx: number;
    angleOffset: number;
    radius: number;
    dir: number;
    speed: number;
  }> = [];

  WHEEL_CENTERS.forEach((wp, wi) => {
    const wheelPivot = new THREE.Group();
    wheelPivot.position.set(wp.x, 0.16, wp.z);

    // Folded horizontally (axle vertical along Y)
    const wheelAsm = new THREE.Group();
    const tire = new THREE.Mesh(new THREE.CylinderGeometry(0.44, 0.44, 0.24, 22), tireMat);
    const rim = new THREE.Mesh(new THREE.CylinderGeometry(0.28, 0.28, 0.26, 16), rimMat);
    const hub = new THREE.Mesh(new THREE.CylinderGeometry(0.16, 0.16, 0.28, 14), cyanGlow);
    wheelAsm.add(tire, rim, hub);
    wheelPivot.add(wheelAsm);

    const cyanRing = new THREE.Mesh(cyanRingGeo, hoverCyanRingMat);
    cyanRing.rotation.x = Math.PI / 2;
    cyanRing.position.y = -0.10;
    wheelPivot.add(cyanRing);
    hoverCyanRings.push(cyanRing);

    const yellowRing = new THREE.Mesh(yellowRingGeo, hoverYellowRingMat);
    yellowRing.rotation.x = Math.PI / 2;
    yellowRing.position.y = -0.125;
    wheelPivot.add(yellowRing);
    hoverYellowRings.push(yellowRing);

    const halo = new THREE.Mesh(haloPlaneGeo, hoverHaloMat);
    halo.rotation.x = Math.PI / 2;
    halo.position.y = -0.14;
    wheelPivot.add(halo);
    hoverHalos.push(halo);

    // 2 electric-yellow protons (clockwise) + 2 cyan negatrons (counter-clockwise)
    for (let p = 0; p < 2; p++) {
      const proton = new THREE.Mesh(particleGeo, protonMat);
      wheelPivot.add(proton);
      hoverParticles.push({
        mesh: proton,
        wheelIdx: wi,
        angleOffset: p * Math.PI + wi * 0.7,
        radius: 0.41,
        dir: 1,
        speed: 4.8,
      });

      const negatron = new THREE.Mesh(particleGeo, negatronMat);
      wheelPivot.add(negatron);
      hoverParticles.push({
        mesh: negatron,
        wheelIdx: wi,
        angleOffset: p * Math.PI + Math.PI / 2 + wi * 0.5,
        radius: 0.51,
        dir: -1,
        speed: 5.4,
      });
    }

    body.add(wheelPivot);
  });

  // Wheel anti-gravity micro-lightning buffers (2 cyan + 2 yellow bolts per wheel, 4 segments each)
  const W_BOLTS_PER_COLOR = WHEEL_CENTERS.length * 2;
  const W_SEGS = 4;
  const wheelCyanPos = new Float32Array(W_BOLTS_PER_COLOR * W_SEGS * 6);
  const wheelCyanGeo = new THREE.BufferGeometry();
  const wheelCyanAttr = new THREE.BufferAttribute(wheelCyanPos, 3).setUsage(THREE.DynamicDrawUsage);
  wheelCyanGeo.setAttribute('position', wheelCyanAttr);
  wheelCyanGeo.setDrawRange(0, 0);
  const wheelCyanMat = new THREE.LineBasicMaterial({
    color: new THREE.Color(0x5fd4ff).multiplyScalar(4.2),
    transparent: true,
    opacity: 0.9,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
    toneMapped: false,
  });
  const wheelArcCyan = new THREE.LineSegments(wheelCyanGeo, wheelCyanMat);
  wheelArcCyan.frustumCulled = false;
  body.add(wheelArcCyan);

  const wheelYellowPos = new Float32Array(W_BOLTS_PER_COLOR * W_SEGS * 6);
  const wheelYellowGeo = new THREE.BufferGeometry();
  const wheelYellowAttr = new THREE.BufferAttribute(wheelYellowPos, 3).setUsage(THREE.DynamicDrawUsage);
  wheelYellowGeo.setAttribute('position', wheelYellowAttr);
  wheelYellowGeo.setDrawRange(0, 0);
  const wheelYellowMat = new THREE.LineBasicMaterial({
    color: new THREE.Color(0xffe44d).multiplyScalar(4.2),
    transparent: true,
    opacity: 0.9,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
    toneMapped: false,
  });
  const wheelArcYellow = new THREE.LineSegments(wheelYellowGeo, wheelYellowMat);
  wheelArcYellow.frustumCulled = false;
  body.add(wheelArcYellow);

  // Rear thrusters + plasma plumes
  const plumeMat = new THREE.MeshBasicMaterial({
    color: new THREE.Color(0x6fd8ff).multiplyScalar(2.2),
    transparent: true,
    opacity: 0.5,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
    side: THREE.DoubleSide,
    toneMapped: false,
  });
  const plumeGeo = new THREE.ConeGeometry(0.19, 1.6, 18, 1, true);
  plumeGeo.translate(0, 0.8, 0);
  const plumes: THREE.Mesh[] = [];
  [-0.45, 0.45].forEach((z) => {
    const noz = new THREE.Mesh(new THREE.CylinderGeometry(0.2, 0.27, 0.45, 20), trim);
    noz.rotation.z = Math.PI / 2;
    noz.position.set(-2.52, 0.52, z);
    body.add(noz);

    const disc = new THREE.Mesh(new THREE.CircleGeometry(0.17, 20), cyanGlow);
    disc.rotation.y = -Math.PI / 2;
    disc.position.set(-2.75, 0.52, z);
    body.add(disc);

    const pl = new THREE.Mesh(plumeGeo, plumeMat);
    pl.rotation.z = Math.PI / 2;
    pl.position.set(-2.76, 0.52, z);
    pl.userData.k = 1;
    body.add(pl);
    plumes.push(pl);
  });
  [-1, 1].forEach((sd) => {
    const pp = new THREE.Mesh(plumeGeo, plumeMat);
    pp.rotation.z = Math.PI / 2;
    pp.position.set(-1.84, 0.36, sd * 1.14);
    pp.userData.k = 0.6;
    body.add(pp);
    plumes.push(pp);
  });

  // White cylindrical micro-reactor with red cap on rear deck
  const reactorBase = new THREE.Mesh(new THREE.CylinderGeometry(0.24, 0.3, 0.22, 18), trim);
  reactorBase.position.set(-1.72, 0.98, 0);
  const reactorBody = new THREE.Mesh(new THREE.CylinderGeometry(0.21, 0.21, 0.42, 18), reactorWhite);
  reactorBody.position.set(-1.72, 1.24, 0);
  const reactorCap = new THREE.Mesh(new THREE.CylinderGeometry(0.22, 0.22, 0.09, 18), reactorRed);
  reactorCap.position.set(-1.72, 1.46, 0);
  body.add(reactorBase, reactorBody, reactorCap);

  // Dorsal flux core + gyroscopic rings
  const housing = new THREE.Mesh(new RoundedBoxGeometry(0.7, 0.14, 0.88, 2, 0.04), trim);
  housing.position.set(-2.12, 0.92, 0);
  body.add(housing);
  const coreMat = new THREE.MeshBasicMaterial({
    color: new THREE.Color(0x5fd4ff).multiplyScalar(3),
    toneMapped: false,
  });
  const core = new THREE.Mesh(new THREE.CapsuleGeometry(0.1, 0.42, 6, 14), coreMat);
  core.rotation.z = Math.PI / 2;
  core.position.set(-2.12, 1.08, 0);
  body.add(core);
  const rings: THREE.Group[] = [];
  [-2.28, -2.12, -1.96].forEach((x, i) => {
    const g = new THREE.Group();
    g.position.set(x, 1.08, 0);
    const tor = new THREE.Mesh(new THREE.TorusGeometry(0.18, 0.022, 8, 26), stainless);
    tor.rotation.y = Math.PI / 2 + 0.5 * (i - 1);
    g.add(tor);
    body.add(g);
    rings.push(g);
  });

  // Front HDR cyan bumper bar (toneMapped: false, multiplier > 1.0) + grille badge ("FX-88") + quad headlights
  const frontCyanBar = new THREE.Mesh(new THREE.BoxGeometry(0.055, 0.06, 2.02), cyanGlow);
  frontCyanBar.position.set(2.68, 0.28, 0);
  body.add(frontCyanBar);

  const grillePlate = new THREE.Mesh(
    new THREE.PlaneGeometry(0.54, 0.2),
    new THREE.MeshBasicMaterial({ map: TEX.grilleBadge })
  );
  grillePlate.position.set(2.71, 0.42, 0);
  grillePlate.rotation.y = Math.PI / 2;
  body.add(grillePlate);

  [-0.72, -0.45, 0.45, 0.72].forEach((z) => {
    const hl = new THREE.Mesh(new THREE.BoxGeometry(0.05, 0.08, 0.22), whiteGlow);
    hl.position.set(2.66, 0.42, z);
    body.add(hl);
  });

  // Rear taillights + rear license plate ("FLUX-88")
  [-0.74, 0.74].forEach((z) => {
    const amberTail = new THREE.Mesh(new THREE.BoxGeometry(0.04, 0.08, 0.36), amberGlow);
    amberTail.position.set(-2.54, 0.62, z);
    const redTail = new THREE.Mesh(new THREE.BoxGeometry(0.04, 0.06, 0.36), redGlow);
    redTail.position.set(-2.54, 0.53, z);
    body.add(amberTail, redTail);
  });

  const rearPlate = new THREE.Mesh(
    new THREE.PlaneGeometry(0.52, 0.26),
    new THREE.MeshBasicMaterial({ map: TEX.plate })
  );
  rearPlate.position.set(-2.56, 0.56, 0);
  rearPlate.rotation.y = -Math.PI / 2;
  body.add(rearPlate);

  // Ventral glow
  const underMat = new THREE.MeshBasicMaterial({
    map: TEX.soft,
    color: new THREE.Color(0x5fd4ff).multiplyScalar(1.4),
    transparent: true,
    opacity: 0.7,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
    toneMapped: false,
  });
  const under = new THREE.Mesh(new THREE.PlaneGeometry(5, 2.6), underMat);
  under.rotation.x = Math.PI / 2;
  under.position.set(0, 0.08, 0);
  body.add(under);

  // Pre-ignition electrical arcs (active >= 74 MPH)
  const ARCS = 12;
  const ASEG = 4;
  const arcPos = new Float32Array(ARCS * ASEG * 6);
  const arcGeo = new THREE.BufferGeometry();
  const arcAttr = new THREE.BufferAttribute(arcPos, 3).setUsage(THREE.DynamicDrawUsage);
  arcGeo.setAttribute('position', arcAttr);
  arcGeo.setDrawRange(0, 0);
  const arcMat = new THREE.LineBasicMaterial({
    color: new THREE.Color(0.75, 0.88, 1).multiplyScalar(5),
    transparent: true,
    opacity: 0,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
    toneMapped: false,
  });
  const arcs = new THREE.LineSegments(arcGeo, arcMat);
  arcs.frustumCulled = false;
  body.add(arcs);

  // 2 fixed vehicle lights (part of the constant 5-light scene budget)
  const spot = new THREE.SpotLight(0xe8f4ff, 380, 55, 0.42, 0.55, 1.6);
  spot.position.set(0, 0.55, 2.6);
  const spotTarget = new THREE.Object3D();
  spotTarget.position.set(0, -2.2, 16);
  root.add(spot, spotTarget);
  spot.target = spotTarget;

  const glowLight = new THREE.PointLight(0x5fd4ff, 30, 14, 2);
  glowLight.position.set(0, -0.3, 0);
  root.add(glowLight);

  root.traverse((o) => {
    if (
      o instanceof THREE.Mesh &&
      (o.material === stainless ||
        o.material === trim ||
        o.material === glass ||
        o.material === reactorWhite ||
        o.material === reactorRed)
    ) {
      o.castShadow = true;
    }
  });

  // Preserve 3 sequential pre-88 MPH discharge anchor points
  const discharges = [V3(2.2, 0.55, 1.0), V3(-0.5, 1.45, 0), V3(2.68, 0.35, -0.6)];
  let arcTimer = 0;
  let wheelArcTimer = 0;
  const _x = V3();
  const _y = V3();
  const _stepOff = V3();
  const cA = new THREE.Color(0x5fd4ff);
  const cB = new THREE.Color(1, 1, 1);
  const cC = new THREE.Color(0xb07bff);
  const cT = new THREE.Color();

  return {
    root,
    body,
    spot,
    glowLight,
    discharges,
    update(dt: number, t: number, { charge = 0, thrust = 0.5, power = 1 }: VehicleUpdateOpts = {}) {
      plumes.forEach((p, i) => {
        const fl = 0.85 + Math.sin(t * 38 + i * 1.7) * 0.12 + Math.random() * 0.06;
        p.scale.y = (0.35 + thrust * 1.25) * fl * (p.userData.k as number);
      });
      hoverCyanRings.forEach((ring, i) => {
        const s = 0.96 + Math.sin(t * 9 + i * 1.4) * 0.05;
        ring.scale.set(s, s, 1);
      });
      hoverYellowRings.forEach((ring, i) => {
        const s = 0.95 + Math.cos(t * 11 + i * 1.6) * 0.06;
        ring.scale.set(s, s, 1);
      });
      hoverHalos.forEach((halo, i) => {
        const s = 0.95 + Math.sin(t * 7 + i * 1.1) * 0.08;
        halo.scale.set(s, s, 1);
      });
      hoverParticles.forEach((hp) => {
        const ang = hp.angleOffset + t * hp.speed * hp.dir * (1 + charge * 0.6);
        hp.mesh.position.set(
          Math.cos(ang) * hp.radius,
          -0.095 + Math.sin(t * 10 + hp.angleOffset) * 0.045,
          Math.sin(ang) * hp.radius
        );
      });
      hoverCyanRingMat.opacity = (0.65 + charge * 0.28) * power;
      hoverYellowRingMat.opacity = (0.62 + charge * 0.3) * power;
      hoverHaloMat.opacity = (0.42 + charge * 0.22) * power;
      protonMat.opacity = 0.92 * power;
      negatronMat.opacity = 0.92 * power;

      wheelArcTimer -= dt;
      if (power > 0.05 && wheelArcTimer <= 0) {
        wheelArcTimer = 0.045;
        let kc = 0;
        let ky = 0;
        const jit = 0.09 + charge * 0.05;
        for (let wi = 0; wi < WHEEL_CENTERS.length; wi++) {
          const wp = WHEEL_CENTERS[wi];
          for (let b = 0; b < 2; b++) {
            const a0 = Math.random() * Math.PI * 2;
            const a1 = a0 + U.rand(0.55, 1.35) * (b % 2 ? 1 : -1);
            const r0 = U.rand(0.36, 0.54);
            const r1 = U.rand(0.36, 0.54);
            _x.set(wp.x + Math.cos(a0) * r0, 0.16 + U.rand(-0.17, 0.04), wp.z + Math.sin(a0) * r0);
            _y.set(wp.x + Math.cos(a1) * r1, 0.16 + U.rand(-0.17, 0.04), wp.z + Math.sin(a1) * r1);
            kc = writeBolt(wheelCyanPos, kc, _x, _y, W_SEGS, jit);

            const ya0 = Math.random() * Math.PI * 2;
            const ya1 = ya0 + U.rand(0.7, 1.8);
            const yr0 = U.rand(0.3, 0.48);
            const yr1 = U.rand(0.3, 0.48);
            _x.set(wp.x + Math.cos(ya0) * yr0, 0.16 + U.rand(-0.17, 0.04), wp.z + Math.sin(ya0) * yr0);
            _y.set(wp.x + Math.cos(ya1) * yr1, 0.16 + U.rand(-0.17, 0.04), wp.z + Math.sin(ya1) * yr1);
            ky = writeBolt(wheelYellowPos, ky, _x, _y, W_SEGS, jit);
          }
        }
        wheelCyanGeo.setDrawRange(0, kc / 3);
        wheelCyanAttr.needsUpdate = true;
        wheelYellowGeo.setDrawRange(0, ky / 3);
        wheelYellowAttr.needsUpdate = true;
        wheelCyanMat.opacity = (0.75 + Math.random() * 0.25) * power;
        wheelYellowMat.opacity = (0.75 + Math.random() * 0.25) * power;
      } else if (power <= 0.05) {
        wheelCyanGeo.setDrawRange(0, 0);
        wheelYellowGeo.setDrawRange(0, 0);
      }

      plumeMat.opacity = 0.32 + thrust * 0.35;
      if (charge < 0.5) cT.copy(cA).lerp(cB, charge * 2);
      else cT.copy(cB).lerp(cC, (charge - 0.5) * 2);
      coreMat.color.copy(cT).multiplyScalar(3 + charge * 5 + Math.sin(t * 30) * charge * 1.5);
      plumeMat.color.copy(cA).lerp(cB, charge * 0.6).multiplyScalar(2.2 + charge * 2);
      rings.forEach((g, i) => {
        g.rotation.x += dt * (3 + charge * 22) * (i % 2 ? -1 : 1);
      });
      underMat.opacity = (0.45 + thrust * 0.4) * power;
      glowLight.intensity = (22 + charge * 90) * power;
      glowLight.color.copy(cT);
      spot.intensity = 380 * power;
      arcTimer -= dt;
      if (charge > 0.02 && arcTimer <= 0) {
        arcTimer = 0.045;
        const nb = Math.ceil(ARCS * charge);
        let k = 0;
        for (let b = 0; b < nb; b++) {
          _x.set(U.rand(-2.4, 2.5), U.rand(0.25, 1.25), U.rand(-1.05, 1.05));
          _stepOff.set(U.rand(-0.9, 0.9), U.rand(-0.3, 0.5), U.rand(-0.5, 0.5));
          _y.copy(_x).add(_stepOff);
          k = writeBolt(arcPos, k, _x, _y, ASEG, 0.18);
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
