import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/examples/jsm/geometries/RoundedBoxGeometry.js';
import { scene } from '../render/renderer';
import { TEX } from '../render/textures';

function emissive(hex: number, k: number): THREE.MeshBasicMaterial {
  return new THREE.MeshBasicMaterial({
    color: new THREE.Color(hex).multiplyScalar(k),
    toneMapped: false,
  });
}

/** BTTF II Hoverboard: fuchsia-pink aerodynamic deck with neon green/yellow stripes and 2 bottom hover pads. */
export function createAeroBoard(): THREE.Group {
  const g = new THREE.Group();
  const deckMat = new THREE.MeshStandardMaterial({
    color: 0xec4899,
    metalness: 0.3,
    roughness: 0.24,
    emissive: 0x9d174d,
    emissiveIntensity: 0.62,
  });
  const greenStripeMat = emissive(0x22c55e, 2.4);
  const yellowStripeMat = emissive(0xfacc15, 2.3);
  const cyanDiscMat = emissive(0x38bdf8, 2.8);
  const padMat = new THREE.MeshStandardMaterial({ color: 0x111827, roughness: 0.78 });
  const discTrimMat = new THREE.MeshStandardMaterial({ color: 0xd6dde6, metalness: 0.95, roughness: 0.2 });

  const deck = new THREE.Mesh(new RoundedBoxGeometry(1.58, 0.11, 0.64, 3, 0.05), deckMat);
  const stripeG = new THREE.Mesh(new THREE.BoxGeometry(1.3, 0.125, 0.16), greenStripeMat);
  const stripeY = new THREE.Mesh(new THREE.BoxGeometry(1.18, 0.13, 0.08), yellowStripeMat);
  const pad = new THREE.Mesh(new THREE.BoxGeometry(0.46, 0.135, 0.5), padMat);
  g.add(deck, stripeG, stripeY, pad);

  const discs: THREE.Mesh[] = [];
  [-0.46, 0.46].forEach((xPos) => {
    const rim = new THREE.Mesh(new THREE.CylinderGeometry(0.22, 0.24, 0.07, 18), discTrimMat);
    rim.position.set(xPos, -0.08, 0);
    const glowDisc = new THREE.Mesh(new THREE.CylinderGeometry(0.15, 0.15, 0.085, 18), cyanDiscMat);
    glowDisc.position.set(xPos, -0.08, 0);
    g.add(rim, glowDisc);
    discs.push(glowDisc);
  });

  g.userData.discs = discs;
  return g;
}

/** Isotopic Cell: brushed metallic cylinder caps with HDR yellow emissive core. */
export function createCell(): THREE.Group {
  const g = new THREE.Group();
  const cap = new THREE.MeshStandardMaterial({ color: 0xcfd6df, map: TEX.brushed, metalness: 0.95, roughness: 0.2 });
  const top = new THREE.Mesh(new THREE.CylinderGeometry(0.3, 0.32, 0.16, 20), cap);
  top.position.y = 0.5;
  const bot = new THREE.Mesh(new THREE.CylinderGeometry(0.32, 0.3, 0.16, 20), cap);
  bot.position.y = -0.5;
  const tube = new THREE.Mesh(
    new THREE.CylinderGeometry(0.27, 0.27, 0.86, 20),
    new THREE.MeshPhysicalMaterial({
      color: 0xe0f2fe,
      roughness: 0.05,
      transparent: true,
      opacity: 0.35,
      clearcoat: 1,
    })
  );
  const core = new THREE.Mesh(new THREE.CylinderGeometry(0.14, 0.14, 0.74, 16), emissive(0xffc23c, 3.4));
  g.add(top, bot, tube, core);
  for (let i = 0; i < 4; i++) {
    const a = (i / 4) * Math.PI * 2;
    const st = new THREE.Mesh(new THREE.CylinderGeometry(0.022, 0.022, 0.96, 6), cap);
    st.position.set(Math.cos(a) * 0.29, 0, Math.sin(a) * 0.29);
    g.add(st);
  }
  return g;
}

/** Sentinel Drone: dark metallic sphere with HDR red equatorial ring. */
export function createDrone(): THREE.Group {
  const g = new THREE.Group();
  g.add(
    new THREE.Mesh(
      new THREE.SphereGeometry(0.6, 22, 16),
      new THREE.MeshStandardMaterial({ color: 0x1a1f2a, metalness: 0.9, roughness: 0.22 })
    )
  );
  const ring = new THREE.Mesh(new THREE.TorusGeometry(0.95, 0.05, 10, 36), emissive(0xff3b55, 2.8));
  ring.rotation.x = Math.PI / 2.3;
  g.add(ring);
  const eye = new THREE.Sprite(
    new THREE.SpriteMaterial({
      map: TEX.soft,
      color: new THREE.Color(0xff3b55).multiplyScalar(4),
      blending: THREE.AdditiveBlending,
      transparent: true,
      depthWrite: false,
      toneMapped: false,
    })
  );
  eye.scale.setScalar(0.9);
  eye.position.z = 0.55;
  g.add(eye);
  g.userData = { ring, eye };
  return g;
}

/** Temporal Inverter: toxic electric-violet & acid-yellow hourglass anomaly with counter-rotating rings. */
export function createTemporalInverter(): THREE.Group {
  const g = new THREE.Group();
  const shellMat = new THREE.MeshStandardMaterial({
    color: 0x160c24,
    metalness: 0.92,
    roughness: 0.18,
  });
  const core = new THREE.Mesh(
    new THREE.OctahedronGeometry(0.46, 0),
    emissive(0xd946ef, 3.2)
  );
  const topPrism = new THREE.Mesh(new THREE.ConeGeometry(0.54, 0.72, 4), shellMat);
  topPrism.position.y = 0.42;
  topPrism.rotation.x = Math.PI;
  const botPrism = new THREE.Mesh(new THREE.ConeGeometry(0.54, 0.72, 4), shellMat);
  botPrism.position.y = -0.42;

  const ringA = new THREE.Mesh(new THREE.TorusGeometry(0.98, 0.048, 10, 36), emissive(0xe879f9, 3.0));
  ringA.rotation.x = Math.PI / 2.4;
  const ringB = new THREE.Mesh(new THREE.TorusGeometry(0.72, 0.036, 10, 32), emissive(0xd9f99d, 3.2));
  ringB.rotation.y = Math.PI / 3;

  const eye = new THREE.Sprite(
    new THREE.SpriteMaterial({
      map: TEX.soft,
      color: new THREE.Color(0xe879f9).multiplyScalar(4),
      blending: THREE.AdditiveBlending,
      transparent: true,
      depthWrite: false,
      toneMapped: false,
    })
  );
  eye.scale.setScalar(1.35);

  g.add(topPrism, botPrism, core, ringA, ringB, eye);
  g.userData = { ringA, ringB, core, eye };
  return g;
}

/** Flux Magnet: cyan-emerald Y-coil with pulsing magnetic rings. */
export function createFluxMagnet(): THREE.Group {
  const g = new THREE.Group();
  const metalMat = new THREE.MeshStandardMaterial({ color: 0xcbd5e1, metalness: 0.9, roughness: 0.22 });
  const coilMat = emissive(0x34d399, 2.8);
  const ringMat = emissive(0x38bdf8, 2.5);

  const stem = new THREE.Mesh(new THREE.BoxGeometry(0.18, 0.48, 0.16), metalMat);
  stem.position.y = -0.22;
  const armL = new THREE.Mesh(new THREE.BoxGeometry(0.16, 0.48, 0.16), coilMat);
  armL.position.set(-0.22, 0.18, 0);
  armL.rotation.z = 0.52;
  const armR = new THREE.Mesh(new THREE.BoxGeometry(0.16, 0.48, 0.16), coilMat);
  armR.position.set(0.22, 0.18, 0);
  armR.rotation.z = -0.52;

  const r1 = new THREE.Mesh(new THREE.TorusGeometry(0.68, 0.036, 8, 28), ringMat);
  const r2 = new THREE.Mesh(new THREE.TorusGeometry(0.92, 0.028, 8, 28), coilMat);
  r2.rotation.x = Math.PI / 3;
  g.add(stem, armL, armR, r1, r2);
  g.userData.rings = [r1, r2];
  return g;
}

/** Mr. Fusion Shield: white/silver cylinder with emerald-gold protective aura ring. */
export function createMrFusionShield(): THREE.Group {
  const g = new THREE.Group();
  const whiteMat = new THREE.MeshStandardMaterial({ color: 0xf1f5f9, roughness: 0.25, metalness: 0.2 });
  const silverMat = new THREE.MeshStandardMaterial({ color: 0x94a3b8, roughness: 0.24, metalness: 0.9 });
  const redMat = new THREE.MeshStandardMaterial({ color: 0xdc2626, roughness: 0.35, metalness: 0.3 });
  const auraMat = emissive(0x38bdf8, 2.6);

  const base = new THREE.Mesh(new THREE.CylinderGeometry(0.26, 0.3, 0.28, 16), silverMat);
  base.position.y = -0.28;
  const body = new THREE.Mesh(new THREE.CylinderGeometry(0.24, 0.24, 0.48, 16), whiteMat);
  body.position.y = 0.1;
  const cap = new THREE.Mesh(new THREE.CylinderGeometry(0.18, 0.24, 0.14, 16), redMat);
  cap.position.y = 0.41;
  const ring = new THREE.Mesh(new THREE.TorusGeometry(0.76, 0.045, 10, 32), auraMat);
  ring.rotation.x = Math.PI / 2.6;
  g.add(base, body, cap, ring);
  g.userData.ring = ring;
  return g;
}

/** Flux Overclock (1.21 GW): spinning golden-cyan octahedron with twin gyro rings. */
export function createFluxOverclock(): THREE.Group {
  const g = new THREE.Group();
  const core = new THREE.Mesh(new THREE.OctahedronGeometry(0.42, 0), emissive(0xfde047, 3.0));
  const ringA = new THREE.Mesh(new THREE.TorusGeometry(0.78, 0.042, 10, 32), emissive(0x38bdf8, 2.8));
  const ringB = new THREE.Mesh(new THREE.TorusGeometry(0.62, 0.032, 8, 28), emissive(0xfbbf24, 3.0));
  ringB.rotation.y = Math.PI / 2;
  g.add(core, ringA, ringB);
  g.userData = { core, ringA, ringB };
  return g;
}

/** Gravity Vortex (Debuff): dark crimson-orange singularity sphere with tilted accretion rings. */
export function createGravityVortex(): THREE.Group {
  const g = new THREE.Group();
  const hole = new THREE.Mesh(
    new THREE.SphereGeometry(0.46, 20, 16),
    new THREE.MeshStandardMaterial({ color: 0x09040a, metalness: 0.9, roughness: 0.15 })
  );
  const ringA = new THREE.Mesh(new THREE.TorusGeometry(0.92, 0.055, 10, 36), emissive(0xf97316, 2.8));
  ringA.rotation.x = Math.PI / 2.5;
  const ringB = new THREE.Mesh(new THREE.TorusGeometry(0.68, 0.038, 10, 32), emissive(0xff3b55, 3.0));
  ringB.rotation.y = Math.PI / 3;
  const eye = new THREE.Sprite(
    new THREE.SpriteMaterial({
      map: TEX.soft,
      color: new THREE.Color(0xf97316).multiplyScalar(3.4),
      blending: THREE.AdditiveBlending,
      transparent: true,
      depthWrite: false,
      toneMapped: false,
    })
  );
  eye.scale.setScalar(1.4);
  g.add(hole, ringA, ringB, eye);
  g.userData = { ringA, ringB, eye };
  return g;
}

/** Surge Mine (Debuff): spiky electric red-yellow overload mine that pushes target speed toward 88 MPH. */
export function createSurgeMine(): THREE.Group {
  const g = new THREE.Group();
  const core = new THREE.Mesh(new THREE.OctahedronGeometry(0.52, 0), emissive(0xff3b55, 2.8));
  const ring = new THREE.Mesh(new THREE.TorusGeometry(0.88, 0.044, 8, 32), emissive(0xfacc15, 3.0));
  ring.rotation.x = Math.PI / 2.2;
  const eye = new THREE.Sprite(
    new THREE.SpriteMaterial({
      map: TEX.soft,
      color: new THREE.Color(0xff3b55).multiplyScalar(3.6),
      blending: THREE.AdditiveBlending,
      transparent: true,
      depthWrite: false,
      toneMapped: false,
    })
  );
  eye.scale.setScalar(1.25);
  g.add(core, ring, eye);
  g.userData = { core, ring, eye };
  return g;
}

export const aeroBoardPool: THREE.Group[] = [createAeroBoard(), createAeroBoard()];
export const cellPool: THREE.Group[] = [createCell(), createCell()];
export const magnetPool: THREE.Group[] = [createFluxMagnet(), createFluxMagnet()];
export const shieldPool: THREE.Group[] = [createMrFusionShield(), createMrFusionShield()];
export const overclockPool: THREE.Group[] = [createFluxOverclock(), createFluxOverclock()];
export const dronePool: THREE.Group[] = [createDrone(), createDrone(), createDrone()];
export const inverterPool: THREE.Group[] = [createTemporalInverter(), createTemporalInverter()];
export const vortexPool: THREE.Group[] = [createGravityVortex(), createGravityVortex()];
export const surgePool: THREE.Group[] = [createSurgeMine(), createSurgeMine()];

/** Flying Newspaper: V-folded vintage front page with subtle warm glow so it stands out in flight. */
export function createNewspaper(): THREE.Group {
  const g = new THREE.Group();
  const pageMat = new THREE.MeshStandardMaterial({
    map: TEX.newspaper,
    roughness: 0.72,
    metalness: 0.04,
    emissive: 0xffe0a8,
    emissiveIntensity: 0.45,
    side: THREE.DoubleSide,
  });
  const pageGeo = new THREE.PlaneGeometry(0.95, 1.25);

  const left = new THREE.Mesh(pageGeo, pageMat);
  left.position.x = -0.44;
  left.rotation.y = 0.28;

  const right = new THREE.Mesh(pageGeo, pageMat);
  right.position.x = 0.44;
  right.rotation.y = -0.28;

  const halo = new THREE.Sprite(
    new THREE.SpriteMaterial({
      map: TEX.soft,
      color: new THREE.Color(0xfde68a).multiplyScalar(1.8),
      blending: THREE.AdditiveBlending,
      transparent: true,
      opacity: 0.45,
      depthWrite: false,
      toneMapped: false,
    })
  );
  halo.scale.setScalar(2.4);
  halo.position.z = -0.15;

  g.add(left, right, halo);
  return g;
}

export const newspaperPool: THREE.Group[] = [createNewspaper(), createNewspaper()];

/** Sports Almanac: tumbling paperback with retro cover & HDR warning halo. */
export function createAlmanac(): THREE.Group {
  const g = new THREE.Group();
  const coverMat = new THREE.MeshStandardMaterial({
    map: TEX.almanac,
    roughness: 0.55,
    metalness: 0.08,
    emissive: 0x3b120c,
    emissiveIntensity: 0.35,
  });
  const pagesMat = new THREE.MeshStandardMaterial({
    color: 0xf3ebd8,
    roughness: 0.85,
    metalness: 0.02,
  });
  const spineMat = new THREE.MeshStandardMaterial({
    color: 0x991b1b,
    roughness: 0.6,
    metalness: 0.1,
  });
  const book = new THREE.Mesh(new THREE.BoxGeometry(0.92, 1.32, 0.16), [
    pagesMat,
    spineMat,
    pagesMat,
    pagesMat,
    coverMat,
    coverMat,
  ]);
  const ring = new THREE.Mesh(
    new THREE.TorusGeometry(0.98, 0.04, 8, 28),
    emissive(0xff5d73, 2.7)
  );
  const glow = new THREE.Sprite(
    new THREE.SpriteMaterial({
      map: TEX.soft,
      color: new THREE.Color(0xff5d73).multiplyScalar(2.6),
      blending: THREE.AdditiveBlending,
      transparent: true,
      opacity: 0.55,
      depthWrite: false,
      toneMapped: false,
    })
  );
  glow.scale.setScalar(2.3);
  g.add(book, ring, glow);
  g.userData = { book, ring, glow };
  return g;
}

export const almanacPool: THREE.Group[] = [createAlmanac(), createAlmanac()];

[
  ...aeroBoardPool,
  ...cellPool,
  ...magnetPool,
  ...shieldPool,
  ...overclockPool,
  ...dronePool,
  ...inverterPool,
  ...vortexPool,
  ...surgePool,
  ...newspaperPool,
  ...almanacPool,
].forEach((m) => {
  m.visible = false;
  scene.add(m);
});

export const takeFree = (pool: THREE.Group[]): THREE.Group | undefined => pool.find((m) => !m.visible);
