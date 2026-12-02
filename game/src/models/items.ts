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

/** Neon Aero-Board: neon magenta aerodynamic deck with HDR cyan stripe and 2 glowing thruster discs. */
export function createAeroBoard(): THREE.Group {
  const g = new THREE.Group();
  const deckMat = new THREE.MeshStandardMaterial({
    color: 0xf43f5e,
    metalness: 0.35,
    roughness: 0.22,
    emissive: 0x9d174d,
    emissiveIntensity: 0.65,
  });
  const cyanStripeMat = emissive(0x38bdf8, 3.4);
  const padMat = new THREE.MeshStandardMaterial({ color: 0x0b101b, roughness: 0.82 });
  const discTrimMat = new THREE.MeshStandardMaterial({ color: 0xd6dde6, metalness: 0.95, roughness: 0.2 });

  const deck = new THREE.Mesh(new RoundedBoxGeometry(1.56, 0.12, 0.64, 3, 0.05), deckMat);
  const stripe = new THREE.Mesh(new THREE.BoxGeometry(1.26, 0.13, 0.2), cyanStripeMat);
  const pad = new THREE.Mesh(new THREE.BoxGeometry(0.48, 0.14, 0.52), padMat);
  g.add(deck, stripe, pad);

  const discs: THREE.Mesh[] = [];
  [-0.46, 0.46].forEach((xPos) => {
    const rim = new THREE.Mesh(new THREE.CylinderGeometry(0.22, 0.24, 0.07, 18), discTrimMat);
    rim.position.set(xPos, -0.08, 0);
    const glowDisc = new THREE.Mesh(new THREE.CylinderGeometry(0.15, 0.15, 0.085, 18), cyanStripeMat);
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

export const aeroBoardPool: THREE.Group[] = [createAeroBoard(), createAeroBoard()];
export const cellPool: THREE.Group[] = [createCell(), createCell()];
export const dronePool: THREE.Group[] = [createDrone(), createDrone(), createDrone()];
export const inverterPool: THREE.Group[] = [createTemporalInverter(), createTemporalInverter()];

[...aeroBoardPool, ...cellPool, ...dronePool, ...inverterPool].forEach((m) => {
  m.visible = false;
  scene.add(m);
});

export const takeFree = (pool: THREE.Group[]): THREE.Group | undefined => pool.find((m) => !m.visible);
