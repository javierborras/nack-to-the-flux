import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/examples/jsm/geometries/RoundedBoxGeometry.js';

export interface Marty3DModel {
  root: THREE.Group;
  update(dt: number, moveSpeed: number, t: number): void;
}

function makeCanvasTexture(
  w: number,
  h: number,
  draw: (g: CanvasRenderingContext2D) => void
): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  draw(c.getContext('2d')!);
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  return t;
}

function createMartyFaceTexture(): THREE.CanvasTexture {
  return makeCanvasTexture(256, 256, (g) => {
    const skin = g.createLinearGradient(0, 0, 0, 256);
    skin.addColorStop(0, '#f3bfa0');
    skin.addColorStop(0.7, '#e7a986');
    skin.addColorStop(1, '#d38e6a');
    g.fillStyle = skin;
    g.fillRect(0, 0, 256, 256);

    // Face is centered at u = 0.5 (x = 128) for SphereGeometry rotated so +Z = u 0.5
    // Brows
    g.fillStyle = '#4f3220';
    g.beginPath();
    g.ellipse(104, 114, 15, 3.2, -0.08, 0, Math.PI * 2);
    g.fill();
    g.beginPath();
    g.ellipse(152, 114, 15, 3.2, 0.08, 0, Math.PI * 2);
    g.fill();

    // Eyes
    for (const ex of [105, 151]) {
      g.fillStyle = '#ffffff';
      g.beginPath();
      g.ellipse(ex, 128, 10, 6.2, 0, 0, Math.PI * 2);
      g.fill();
      g.strokeStyle = '#2b1b14';
      g.lineWidth = 2;
      g.stroke();

      g.fillStyle = '#4a6b82';
      g.beginPath();
      g.arc(ex, 128, 4.4, 0, Math.PI * 2);
      g.fill();
      g.fillStyle = '#111111';
      g.beginPath();
      g.arc(ex, 128, 2.2, 0, Math.PI * 2);
      g.fill();
      g.fillStyle = '#ffffff';
      g.beginPath();
      g.arc(ex + 1.4, 126.6, 1.1, 0, Math.PI * 2);
      g.fill();
    }

    // Subtle nose & mouth
    g.strokeStyle = '#8b4e38';
    g.lineWidth = 2.4;
    g.lineCap = 'round';
    g.beginPath();
    g.moveTo(124, 148);
    g.quadraticCurveTo(128, 154, 132, 148);
    g.stroke();

    g.strokeStyle = '#5a2d20';
    g.lineWidth = 2.5;
    g.beginPath();
    g.moveTo(114, 169);
    g.quadraticCurveTo(128, 173, 142, 169);
    g.stroke();
  });
}

function createMartyTorsoTexture(): THREE.CanvasTexture {
  return makeCanvasTexture(512, 512, (g) => {
    // Base quilted red-orange puffer vest across back & sides
    const vestGrad = g.createLinearGradient(0, 0, 0, 512);
    vestGrad.addColorStop(0, '#e86142');
    vestGrad.addColorStop(0.55, '#d6482e');
    vestGrad.addColorStop(1, '#9d2c1b');
    g.fillStyle = vestGrad;
    g.fillRect(0, 0, 512, 512);

    // Horizontal quilted baffles on vest
    g.strokeStyle = '#7e2012';
    g.lineWidth = 5;
    for (const y of [130, 235, 340]) {
      g.beginPath();
      g.moveTo(0, y);
      g.lineTo(512, y);
      g.stroke();
    }

    // Denim jacket hem at bottom
    g.fillStyle = '#3f5a78';
    g.fillRect(0, 428, 512, 84);
    g.strokeStyle = '#24374d';
    g.lineWidth = 3;
    g.strokeRect(0, 428, 512, 84);

    // Front opening (centered around x = 256, width = 156) -> plaid shirt + denim lapels
    const fx = 186;
    const fw = 140;
    g.fillStyle = '#edf2f7';
    g.fillRect(fx, 0, fw, 428);

    // Blue-and-white plaid check pattern on shirt
    for (let x = fx; x < fx + fw; x += 20) {
      g.fillStyle = 'rgba(94, 127, 166, 0.42)';
      g.fillRect(x, 0, 8, 428);
    }
    for (let y = 0; y < 428; y += 20) {
      g.fillStyle = 'rgba(72, 106, 148, 0.42)';
      g.fillRect(fx, y, fw, 8);
    }
    // Shirt buttons
    g.fillStyle = '#ffffff';
    for (let y = 68; y < 400; y += 64) {
      g.beginPath();
      g.arc(256, y, 4.5, 0, Math.PI * 2);
      g.fill();
    }

    // Denim jacket inner lapels flanking the shirt
    g.fillStyle = '#4e6a87';
    g.fillRect(fx - 14, 0, 32, 428);
    g.fillRect(fx + fw - 18, 0, 32, 428);
    g.fillStyle = '#b4c0cc';
    for (let y = 80; y < 390; y += 78) {
      g.beginPath();
      g.arc(fx + 6, y, 4, 0, Math.PI * 2);
      g.arc(fx + fw - 6, y, 4, 0, Math.PI * 2);
      g.fill();
    }
  });
}

function createCuffDotsTexture(): THREE.CanvasTexture {
  return makeCanvasTexture(128, 64, (g) => {
    g.fillStyle = '#e5d4b7';
    g.fillRect(0, 0, 128, 64);
    g.strokeStyle = '#9b8362';
    g.lineWidth = 1.8;
    for (let y = 12; y < 60; y += 18) {
      for (let x = 12; x < 124; x += 22) {
        g.beginPath();
        g.arc(x + ((y % 36) ? 8 : 0), y, 3, 0, Math.PI * 2);
        g.stroke();
      }
    }
  });
}

function createShoeTexture(): THREE.CanvasTexture {
  return makeCanvasTexture(256, 128, (g) => {
    g.fillStyle = '#f2ead7';
    g.fillRect(0, 0, 256, 128);
    // Outsole rim
    g.fillStyle = '#e2d7be';
    g.fillRect(0, 96, 256, 32);
    g.fillStyle = '#2d1e18';
    g.fillRect(0, 118, 256, 10);
    // Crimson swoosh & heel panel
    g.fillStyle = '#a83226';
    g.beginPath();
    g.moveTo(40, 68);
    g.quadraticCurveTo(130, 88, 224, 42);
    g.quadraticCurveTo(140, 102, 40, 84);
    g.closePath();
    g.fill();
    g.fillRect(0, 18, 42, 64);
  });
}

function createContactShadowTexture(): THREE.CanvasTexture {
  return makeCanvasTexture(128, 128, (g) => {
    const rad = g.createRadialGradient(64, 64, 6, 64, 64, 62);
    rad.addColorStop(0, 'rgba(0, 0, 0, 0.42)');
    rad.addColorStop(0.65, 'rgba(0, 0, 0, 0.16)');
    rad.addColorStop(1, 'rgba(0, 0, 0, 0)');
    g.fillStyle = rad;
    g.fillRect(0, 0, 128, 128);
  });
}

/**
 * Sculpted Non-Roblox 3D Marty McFly (curved Capsule/Sphere/Lathe anatomy + painted textures
 * matching _assets/personajes/Marty/marti svg1.svg).
 * Facing +Z by default (rotates smoothly toward movement direction).
 */
export function createMarty3D(): Marty3DModel {
  const root = new THREE.Group();
  const body = new THREE.Group();
  root.add(body);

  // Soft ground contact shadow
  const shadow = new THREE.Mesh(
    new THREE.CircleGeometry(0.32, 24),
    new THREE.MeshBasicMaterial({
      map: createContactShadowTexture(),
      transparent: true,
      depthWrite: false,
    })
  );
  shadow.rotation.x = -Math.PI / 2;
  shadow.position.y = 0.008;
  root.add(shadow);

  // Materials
  const skinMat = new THREE.MeshStandardMaterial({ color: 0xeab08e, roughness: 0.72, metalness: 0.02 });
  const faceMat = new THREE.MeshStandardMaterial({ map: createMartyFaceTexture(), roughness: 0.72 });
  const hairMat = new THREE.MeshStandardMaterial({ color: 0x573722, roughness: 0.85, metalness: 0.02 });
  const torsoMat = new THREE.MeshStandardMaterial({ map: createMartyTorsoTexture(), roughness: 0.65, metalness: 0.04 });
  const vestCollarMat = new THREE.MeshStandardMaterial({ color: 0xc94228, roughness: 0.6 });
  const denimMat = new THREE.MeshStandardMaterial({ color: 0x547292, roughness: 0.78, metalness: 0.03 });
  const cuffMat = new THREE.MeshStandardMaterial({ map: createCuffDotsTexture(), roughness: 0.78 });
  const jeansMat = new THREE.MeshStandardMaterial({ color: 0x456b99, roughness: 0.8, metalness: 0.03 });
  const shoeMat = new THREE.MeshStandardMaterial({ map: createShoeTexture(), roughness: 0.55, metalness: 0.06 });
  const watchMat = new THREE.MeshStandardMaterial({ color: 0x22252a, roughness: 0.4, metalness: 0.4 });

  // =========================================================================
  // 1. CONTORTED SCULPTED TORSO (LatheGeometry chest/waist + puffy collar)
  // =========================================================================
  const torsoPts = [
    new THREE.Vector2(0.01, -0.26),
    new THREE.Vector2(0.155, -0.25),
    new THREE.Vector2(0.165, -0.1),
    new THREE.Vector2(0.195, 0.08),
    new THREE.Vector2(0.185, 0.22),
    new THREE.Vector2(0.09, 0.27),
    new THREE.Vector2(0.01, 0.27),
  ];
  const torsoGeo = new THREE.LatheGeometry(torsoPts, 24);
  torsoGeo.scale(1.12, 1.0, 0.76);
  // Three.js LatheGeometry places u=0.5 (phi=PI) along -Z; rotate PI so chest/plaid faces +Z!
  const torsoMesh = new THREE.Mesh(torsoGeo, torsoMat);
  torsoMesh.position.set(0, 1.15, 0);
  torsoMesh.rotation.y = Math.PI;
  torsoMesh.castShadow = true;
  body.add(torsoMesh);

  // Sculpted puffy red vest collar
  const collar = new THREE.Mesh(new THREE.TorusGeometry(0.115, 0.042, 12, 20, Math.PI * 1.42), vestCollarMat);
  collar.position.set(0, 1.405, -0.01);
  collar.rotation.x = Math.PI * 0.5;
  collar.rotation.z = -Math.PI * 0.21;
  collar.castShadow = true;
  body.add(collar);

  // Pelvis / denim hips
  const pelvis = new THREE.Mesh(new THREE.SphereGeometry(0.175, 18, 12), jeansMat);
  pelvis.scale.set(1.06, 0.68, 0.76);
  pelvis.position.set(0, 0.88, 0);
  pelvis.castShadow = true;
  body.add(pelvis);

  // =========================================================================
  // 2. ARTICULATED SCULPTED LEGS + NIKE BRUIN SNEAKERS
  // =========================================================================
  const makeLeg = (xOff: number): { hip: THREE.Group; knee: THREE.Group } => {
    const hip = new THREE.Group();
    hip.position.set(xOff, 0.86, 0);

    const thigh = new THREE.Mesh(new THREE.CapsuleGeometry(0.082, 0.26, 8, 14), jeansMat);
    thigh.position.set(0, -0.18, 0);
    thigh.castShadow = true;
    hip.add(thigh);

    const knee = new THREE.Group();
    knee.position.set(0, -0.37, 0);
    hip.add(knee);

    const shin = new THREE.Mesh(new THREE.CapsuleGeometry(0.07, 0.26, 8, 14), jeansMat);
    shin.position.set(0, -0.18, 0);
    shin.castShadow = true;
    knee.add(shin);

    // Contoured sneaker
    const shoeBase = new THREE.Mesh(new RoundedBoxGeometry(0.125, 0.1, 0.235, 4, 0.036), shoeMat);
    shoeBase.position.set(0, -0.43, 0.042);
    shoeBase.castShadow = true;
    knee.add(shoeBase);

    const toeCap = new THREE.Mesh(new THREE.SphereGeometry(0.06, 12, 10), shoeMat);
    toeCap.scale.set(1.02, 0.72, 1.18);
    toeCap.position.set(0, -0.44, 0.13);
    knee.add(toeCap);

    return { hip, knee };
  };

  const leftLeg = makeLeg(-0.105);
  const rightLeg = makeLeg(0.105);
  body.add(leftLeg.hip, rightLeg.hip);

  // =========================================================================
  // 3. ARTICULATED SCULPTED ARMS + ROLLED CUFFS + HANDS
  // =========================================================================
  const makeArm = (xOff: number, withWatch: boolean): { shoulder: THREE.Group; elbow: THREE.Group } => {
    const shoulder = new THREE.Group();
    shoulder.position.set(xOff, 1.34, 0);

    const upper = new THREE.Mesh(new THREE.CapsuleGeometry(0.064, 0.19, 8, 12), denimMat);
    upper.position.set(0, -0.12, 0);
    upper.castShadow = true;
    shoulder.add(upper);

    const elbow = new THREE.Group();
    elbow.position.set(0, -0.25, 0);
    shoulder.add(elbow);

    const forearm = new THREE.Mesh(new THREE.CapsuleGeometry(0.056, 0.14, 8, 12), denimMat);
    forearm.position.set(0, -0.09, 0.01);
    forearm.castShadow = true;
    elbow.add(forearm);

    const cuff = new THREE.Mesh(new THREE.CylinderGeometry(0.061, 0.063, 0.07, 14), cuffMat);
    cuff.position.set(0, -0.18, 0.012);
    cuff.castShadow = true;
    elbow.add(cuff);

    if (withWatch) {
      const watch = new THREE.Mesh(new THREE.CylinderGeometry(0.048, 0.048, 0.024, 12), watchMat);
      watch.position.set(0, -0.225, 0.014);
      elbow.add(watch);
    }

    const hand = new THREE.Mesh(new THREE.SphereGeometry(0.052, 12, 10), skinMat);
    hand.scale.set(0.85, 1.15, 0.95);
    hand.position.set(0, -0.265, 0.018);
    hand.castShadow = true;
    elbow.add(hand);

    return { shoulder, elbow };
  };

  const leftArm = makeArm(-0.235, true);
  const rightArm = makeArm(0.235, false);
  body.add(leftArm.shoulder, rightArm.shoulder);

  // =========================================================================
  // 4. SCULPTED HEAD + FEATHERED 80s HAIR
  // =========================================================================
  const neck = new THREE.Mesh(new THREE.CylinderGeometry(0.055, 0.065, 0.11, 14), skinMat);
  neck.position.set(0, 1.43, 0);
  body.add(neck);

  const headGroup = new THREE.Group();
  headGroup.position.set(0, 1.565, 0.01);
  body.add(headGroup);

  const head = new THREE.Mesh(new THREE.SphereGeometry(0.118, 22, 18), faceMat);
  head.scale.set(0.92, 1.08, 0.96);
  // SphereGeometry UV u=0.5 points along -X by default; rotate -PI/2 so u=0.5 faces +Z!
  head.rotation.y = -Math.PI * 0.5;
  head.castShadow = true;
  headGroup.add(head);

  // Ears
  for (const s of [-1, 1]) {
    const ear = new THREE.Mesh(new THREE.SphereGeometry(0.026, 10, 8), skinMat);
    ear.scale.set(0.55, 1.0, 0.8);
    ear.position.set(s * 0.108, -0.01, 0);
    headGroup.add(ear);
  }

  // Multi-piece sculpted 80s feathered hair
  const hairCrown = new THREE.Mesh(new THREE.SphereGeometry(0.125, 18, 14), hairMat);
  hairCrown.scale.set(0.98, 1.04, 1.04);
  hairCrown.position.set(0, 0.026, -0.015);
  hairCrown.castShadow = true;
  headGroup.add(hairCrown);

  const hairBack = new THREE.Mesh(new THREE.CapsuleGeometry(0.095, 0.06, 8, 12), hairMat);
  hairBack.scale.set(1.1, 1.0, 0.72);
  hairBack.position.set(0, -0.025, -0.062);
  hairBack.rotation.x = 0.18;
  headGroup.add(hairBack);

  // Swept front bangs
  for (const s of [-1, 1]) {
    const bang = new THREE.Mesh(new THREE.SphereGeometry(0.062, 12, 10), hairMat);
    bang.scale.set(1.1, 0.55, 0.85);
    bang.position.set(s * 0.048, 0.095, 0.072);
    bang.rotation.z = -s * 0.35;
    headGroup.add(bang);
  }

  let walkPhase = 0;

  return {
    root,
    update(dt: number, moveSpeed: number, t: number): void {
      const moving = moveSpeed > 0.06;
      if (moving) {
        walkPhase += dt * Math.min(12, moveSpeed * 3.9);
        const swing = Math.sin(walkPhase) * 0.55;
        leftLeg.hip.rotation.x = swing;
        rightLeg.hip.rotation.x = -swing;
        leftLeg.knee.rotation.x = Math.max(0, -Math.cos(walkPhase) * 0.45);
        rightLeg.knee.rotation.x = Math.max(0, Math.cos(walkPhase) * 0.45);

        leftArm.shoulder.rotation.x = -swing * 0.65;
        rightArm.shoulder.rotation.x = swing * 0.65;
        leftArm.elbow.rotation.x = -0.25 - Math.max(0, swing) * 0.25;
        rightArm.elbow.rotation.x = -0.25 - Math.max(0, -swing) * 0.25;

        body.position.y = Math.abs(Math.sin(walkPhase)) * 0.032;
        body.rotation.z = Math.sin(walkPhase) * 0.025;
      } else {
        const damp = 1 - Math.exp(-12 * dt);
        leftLeg.hip.rotation.x *= 1 - damp;
        rightLeg.hip.rotation.x *= 1 - damp;
        leftLeg.knee.rotation.x *= 1 - damp;
        rightLeg.knee.rotation.x *= 1 - damp;
        leftArm.shoulder.rotation.x *= 1 - damp;
        rightArm.shoulder.rotation.x *= 1 - damp;
        leftArm.elbow.rotation.x += (-0.15 - leftArm.elbow.rotation.x) * damp;
        rightArm.elbow.rotation.x += (-0.15 - rightArm.elbow.rotation.x) * damp;
        body.position.y = Math.sin(t * 2.1) * 0.005;
        body.rotation.z *= 1 - damp;
      }
    },
  };
}
