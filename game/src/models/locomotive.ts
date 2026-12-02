import * as THREE from 'three';
import { scene } from '../render/renderer';
import { TEX } from '../render/textures';

export interface LocomotiveRig {
  root: THREE.Group;
  rail: THREE.Mesh;
  railMat: THREE.MeshBasicMaterial;
  update: (dt: number, speed: number) => void;
}

/**
 * 19th-century flying steam locomotive in black iron with golden-bronze fillets
 * and HDR cyan plasma headlamp (toneMapped: false).
 */
export function createLocomotive(): LocomotiveRig {
  const root = new THREE.Group();
  const iron = new THREE.MeshStandardMaterial({
    color: 0x14161c,
    metalness: 0.78,
    roughness: 0.4,
    emissive: 0x07172b,
    emissiveIntensity: 0.55,
  });
  const brass = new THREE.MeshStandardMaterial({
    color: 0xc59b42,
    metalness: 1,
    roughness: 0.28,
  });
  const red = new THREE.MeshStandardMaterial({
    color: 0x5a1512,
    metalness: 0.2,
    roughness: 0.6,
  });
  const cyanLampMat = new THREE.MeshBasicMaterial({
    color: new THREE.Color(0x5fd4ff).multiplyScalar(5.5),
    toneMapped: false,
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

  // Boiler + smokebox + golden-bronze bands
  add(new THREE.CylinderGeometry(1.0, 1.0, 6, 24), iron, 0.5, 2.0, 0, 0, 0, Math.PI / 2);
  add(new THREE.CylinderGeometry(1.06, 1.06, 1.2, 24), iron, 3.9, 2.0, 0, 0, 0, Math.PI / 2);
  [1.8, 1.2, -0.6, -2.0].forEach((x) =>
    add(new THREE.CylinderGeometry(1.04, 1.04, 0.1, 24), brass, x, 2.0, 0, 0, 0, Math.PI / 2)
  );
  // Smokestack & steam dome
  add(new THREE.CylinderGeometry(0.35, 0.48, 1.6, 16), iron, 3.6, 3.6, 0);
  add(new THREE.CylinderGeometry(0.62, 0.36, 0.45, 16), iron, 3.6, 4.55, 0);
  add(new THREE.CylinderGeometry(0.64, 0.64, 0.08, 16), brass, 3.6, 4.76, 0);
  add(new THREE.SphereGeometry(0.55, 16, 10, 0, Math.PI * 2, 0, Math.PI / 2), brass, 1.4, 2.95, 0);

  // Cab, roof, running board, cowcatcher, tender
  add(new THREE.BoxGeometry(2.2, 2.4, 2.4), red, -3.0, 2.6, 0);
  add(new THREE.BoxGeometry(2.6, 0.15, 2.7), iron, -3.0, 3.88, 0);
  add(new THREE.BoxGeometry(8.6, 0.4, 1.8), iron, 0, 0.95, 0);
  add(new THREE.BoxGeometry(8.64, 0.08, 1.84), brass, 0, 1.15, 0);
  add(new THREE.BoxGeometry(0.9, 0.7, 1.9), iron, 4.75, 0.65, 0, 0, 0, 0.55);
  add(new THREE.BoxGeometry(4.0, 2.2, 2.4), iron, -6.7, 1.9, 0);
  add(new THREE.BoxGeometry(4.04, 0.08, 2.44), brass, -6.7, 3.0, 0);
  add(
    new THREE.BoxGeometry(3.6, 0.5, 2.0),
    new THREE.MeshStandardMaterial({ color: 0x0a0a0a, roughness: 1 }),
    -6.7,
    3.15,
    0
  );

  // HDR Cyan Plasma Headlamp
  add(new THREE.BoxGeometry(0.5, 0.5, 0.5), brass, 4.45, 3.0, 0);
  add(new THREE.CylinderGeometry(0.22, 0.22, 0.12, 16), cyanLampMat, 4.72, 3.0, 0, 0, 0, Math.PI / 2);
  const lamp = new THREE.Sprite(
    new THREE.SpriteMaterial({
      map: TEX.soft,
      color: new THREE.Color(0x5fd4ff).multiplyScalar(5.5),
      blending: THREE.AdditiveBlending,
      transparent: true,
      depthWrite: false,
      toneMapped: false,
    })
  );
  lamp.position.set(4.82, 3.0, 0);
  lamp.scale.setScalar(3.0);
  root.add(lamp);

  const wheels: THREE.Mesh[] = [];
  const rods: Array<{ m: THREE.Mesh; sd: number }> = [];
  [-1, 1].forEach((sd) => {
    [-1.8, -0.2, 1.4].forEach((x) => {
      const w = add(
        new THREE.CylinderGeometry(0.85, 0.85, 0.16, 26),
        iron,
        x,
        0.85,
        sd * 1.02,
        Math.PI / 2,
        0,
        0
      );
      add(
        new THREE.CylinderGeometry(0.2, 0.2, 0.2, 12),
        brass,
        x,
        0.85,
        sd * 1.1,
        Math.PI / 2,
        0,
        0
      );
      wheels.push(w);
    });
    [-6.0, -7.4].forEach((x) =>
      wheels.push(
        add(
          new THREE.CylinderGeometry(0.5, 0.5, 0.14, 18),
          iron,
          x,
          0.5,
          sd * 1.02,
          Math.PI / 2,
          0,
          0
        )
      )
    );
    rods.push({
      m: add(new THREE.BoxGeometry(3.4, 0.12, 0.08), brass, -0.2, 0.85, sd * 1.14),
      sd,
    });
  });

  const railMat = new THREE.MeshBasicMaterial({
    color: new THREE.Color(0x5fd4ff).multiplyScalar(2.5),
    transparent: true,
    opacity: 0,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
    toneMapped: false,
  });
  const rail = new THREE.Mesh(new THREE.BoxGeometry(220, 0.06, 0.06), railMat);
  root.traverse((o) => {
    if (o instanceof THREE.Mesh) o.castShadow = true;
  });
  root.visible = false;

  return {
    root,
    rail,
    railMat,
    update(dt: number, speed: number) {
      const ang = (speed * dt) / 0.85;
      wheels.forEach((w) => {
        w.rotation.y -= ang;
      });
      rods.forEach((r) => {
        const ph = wheels[0].rotation.y;
        r.m.position.set(-0.2 + Math.cos(ph) * 0.3, 0.85 + Math.sin(ph) * 0.3, r.sd * 1.14);
      });
    },
  };
}

export const loco = createLocomotive();
scene.add(loco.root, loco.rail);
