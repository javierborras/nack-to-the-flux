import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/examples/jsm/geometries/RoundedBoxGeometry.js';
import { LORE_CONFIG } from '../config/lore.config';
import { loadForgedTexture } from '../render/textures';

export interface ObstacleBox {
  minX: number;
  maxX: number;
  minZ: number;
  maxZ: number;
}

export interface Cafe80sScene {
  root: THREE.Group;
  floorMesh: THREE.Mesh;
  cabinetGroup: THREE.Group;
  crtMesh: THREE.Mesh;
  joystickPivot: THREE.Group;
  fireButtonMesh: THREE.Mesh;
  promptGroup: THREE.Group;
  colliders: readonly ObstacleBox[];
  update(dt: number, t: number, inCabinet: boolean, joyX: number, joyY: number, firePress: number): void;
}

function makeCanvasTex(
  w: number,
  h: number,
  draw: (g: CanvasRenderingContext2D) => void,
  repeat?: [number, number]
): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  draw(c.getContext('2d')!);
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  if (repeat) {
    tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
    tex.repeat.set(repeat[0], repeat[1]);
  }
  return tex;
}

function createCheckeredTileTexture(): THREE.CanvasTexture {
  return makeCanvasTex(
    128,
    128,
    (g) => {
      g.fillStyle = '#d4d1ca';
      g.fillRect(0, 0, 128, 128);
      g.fillStyle = '#181b22';
      g.fillRect(0, 0, 64, 64);
      g.fillRect(64, 64, 64, 64);
      g.strokeStyle = 'rgba(0,0,0,0.16)';
      g.lineWidth = 2;
      g.strokeRect(0, 0, 64, 64);
      g.strokeRect(64, 64, 64, 64);
    },
    [10, 10]
  );
}

function createWoodStripTexture(): THREE.CanvasTexture {
  return makeCanvasTex(
    128,
    128,
    (g) => {
      g.fillStyle = '#a87444';
      g.fillRect(0, 0, 128, 128);
      for (let i = 0; i < 4; i++) {
        g.fillStyle = i % 2 === 0 ? '#976336' : '#b47f4d';
        g.fillRect(i * 32, 0, 30, 128);
        g.fillStyle = 'rgba(50, 24, 10, 0.28)';
        g.fillRect(i * 32 + 30, 0, 2, 128);
      }
    },
    [3, 8]
  );
}

function createConfettiTableTexture(): THREE.CanvasTexture {
  return makeCanvasTex(256, 256, (g) => {
    g.fillStyle = '#d8e2eb';
    g.fillRect(0, 0, 256, 256);
    const cols = ['#ec4899', '#38bdf8', '#eab308', '#fb923c', '#14b8a6', '#1e293b'];
    for (let i = 0; i < 65; i++) {
      g.fillStyle = cols[i % cols.length];
      const x = ((i * 53) % 236) + 10;
      const y = ((i * 97) % 236) + 10;
      g.save();
      g.translate(x, y);
      g.rotate((i * 0.7) % Math.PI);
      if (i % 3 === 0) g.fillRect(-10, -3, 20, 6);
      else if (i % 3 === 1) {
        g.beginPath();
        g.arc(0, 0, 6, 0, Math.PI * 2);
        g.fill();
      } else {
        g.beginPath();
        g.moveTo(0, -8);
        g.lineTo(8, 7);
        g.lineTo(-8, 7);
        g.closePath();
        g.fill();
      }
      g.restore();
    }
  });
}

function createMarqueeTexture(): THREE.CanvasTexture {
  return makeCanvasTex(512, 160, (g) => {
    // 80s sunset-horizon dark backlit marquee backdrop
    const bg = g.createLinearGradient(0, 0, 0, 160);
    bg.addColorStop(0, '#070b18');
    bg.addColorStop(0.55, '#13162b');
    bg.addColorStop(0.84, '#3b1525');
    bg.addColorStop(1, '#5c2416');
    g.fillStyle = bg;
    g.fillRect(0, 0, 512, 160);

    // Subtle horizontal 80s scan-stripes across lower horizon
    g.fillStyle = 'rgba(245, 158, 11, 0.14)';
    for (let y = 96; y < 152; y += 8) {
      g.fillRect(14, y, 484, 3);
    }

    // Diagonal 80s speed stripes on left & right wings
    const drawWingStripes = (xStart: number, dir: number): void => {
      const cols = ['#14b8a6', '#f59e0b', '#ef4444'];
      for (let i = 0; i < cols.length; i++) {
        g.fillStyle = cols[i];
        g.beginPath();
        const ox = xStart + dir * i * 16;
        g.moveTo(ox, 14);
        g.lineTo(ox + dir * 10, 14);
        g.lineTo(ox + dir * 28, 146);
        g.lineTo(ox + dir * 18, 146);
        g.closePath();
        g.fill();
      }
    };
    drawWingStripes(18, 1);
    drawWingStripes(494, -1);

    // Double neon-retro outer frame
    g.strokeStyle = '#22c55e';
    g.lineWidth = 4;
    g.strokeRect(8, 8, 496, 144);
    g.strokeStyle = '#f59e0b';
    g.lineWidth = 2;
    g.strokeRect(14, 14, 484, 132);

    // Bold 80s extruded WILD GUNMAN title
    g.font = 'italic 900 52px "Inter", system-ui, sans-serif';
    g.textAlign = 'center';
    g.textBaseline = 'middle';
    g.fillStyle = '#090d16';
    g.fillText('WILD GUNMAN', 260, 68);
    g.fillStyle = '#15803d';
    g.fillText('WILD GUNMAN', 258, 65);
    const titleGrad = g.createLinearGradient(0, 34, 0, 88);
    titleGrad.addColorStop(0, '#bbf7d0');
    titleGrad.addColorStop(0.45, '#4ade80');
    titleGrad.addColorStop(1, '#16a34a');
    g.fillStyle = titleGrad;
    g.fillText('WILD GUNMAN', 256, 62);

    // Classic Nintendo red oval pill
    g.fillStyle = 'rgba(15, 23, 42, 0.85)';
    g.beginPath();
    g.ellipse(256, 118, 68, 17, 0, 0, Math.PI * 2);
    g.fill();
    g.strokeStyle = '#ef4444';
    g.lineWidth = 3;
    g.stroke();
    g.fillStyle = '#f87171';
    g.font = '800 18px "Inter", system-ui, sans-serif';
    g.fillText('Nintendo', 256, 119);

    // Tiny 80s arcade corner rivets & sub-label
    g.fillStyle = '#cbd5e1';
    g.font = '700 10px "JetBrains Mono", monospace';
    g.fillText('1 OR 2 PLAYERS', 120, 119);
    g.fillText('VS. SYSTEM · 1984', 392, 119);
  });
}

function createBezelTexture(): THREE.CanvasTexture {
  return makeCanvasTex(512, 384, (g) => {
    // Deep gunmetal-indigo 80s bezel surround
    g.fillStyle = '#0c101b';
    g.fillRect(0, 0, 512, 384);

    // Retro 80s triple pinstripe border around outer edge
    g.strokeStyle = '#14b8a6';
    g.lineWidth = 4;
    g.strokeRect(6, 6, 500, 372);
    g.strokeStyle = '#f59e0b';
    g.lineWidth = 2;
    g.strokeRect(13, 13, 486, 358);

    // Top speaker grille slots + VS badge
    g.fillStyle = '#1e293b';
    for (let i = 0; i < 11; i++) {
      g.fillRect(36 + i * 11, 22, 6, 14);
      g.fillRect(470 - i * 11, 22, 6, 14);
    }
    g.fillStyle = '#f59e0b';
    g.font = '800 11px "JetBrains Mono", monospace';
    g.textAlign = 'center';
    g.fillText('★ WILD GUNMAN · ARCADE CRT ★', 256, 32);

    // Inner recessed CRT shadow frame
    g.fillStyle = '#04060a';
    g.fillRect(28, 46, 456, 286);
    g.strokeStyle = '#ef4444';
    g.lineWidth = 2.5;
    g.strokeRect(26, 44, 460, 290);

    // Bottom 80s instruction cards
    g.fillStyle = '#141c2e';
    g.fillRect(26, 342, 198, 24);
    g.fillRect(288, 342, 198, 24);
    g.strokeStyle = '#38bdf8';
    g.lineWidth = 1.5;
    g.strokeRect(26, 342, 198, 24);
    g.strokeStyle = '#f59e0b';
    g.strokeRect(288, 342, 198, 24);

    g.fillStyle = '#e2e8f0';
    g.font = '700 10px "JetBrains Mono", monospace';
    g.fillText('WAIT FOR "FIRE!!" · AIM', 125, 358);
    g.fillStyle = '#fde68a';
    g.fillText('1 CREDIT = 25¢ · HIGH SCORE', 387, 358);
  });
}

function createControlPanelDecal(): THREE.CanvasTexture {
  return makeCanvasTex(512, 192, (g) => {
    // Classic 80s midnight-navy control deck
    const bg = g.createLinearGradient(0, 0, 0, 192);
    bg.addColorStop(0, '#131b2e');
    bg.addColorStop(1, '#0c111e');
    g.fillStyle = bg;
    g.fillRect(0, 0, 512, 192);

    // Vibrant 80s horizontal & angled racing stripes
    g.fillStyle = '#14b8a6';
    g.fillRect(10, 16, 492, 6);
    g.fillStyle = '#f59e0b';
    g.fillRect(10, 25, 492, 5);
    g.fillStyle = '#ef4444';
    g.fillRect(10, 33, 492, 4);

    // Outer chrome/amber trim border
    g.strokeStyle = '#38bdf8';
    g.lineWidth = 4;
    g.strokeRect(6, 6, 500, 180);

    // Left: Concentric red/amber bullseye target ring around FIRE (128, 98)
    g.strokeStyle = '#ef4444';
    g.lineWidth = 4;
    g.beginPath();
    g.arc(128, 98, 44, 0, Math.PI * 2);
    g.stroke();
    g.strokeStyle = '#f59e0b';
    g.lineWidth = 2;
    g.beginPath();
    g.arc(128, 98, 52, 0, Math.PI * 2);
    g.stroke();

    // Center: Retro 1P / 2P metallic plate
    g.fillStyle = '#1e293b';
    g.fillRect(212, 52, 88, 96);
    g.strokeStyle = '#94a3b8';
    g.lineWidth = 2;
    g.strokeRect(212, 52, 88, 96);
    g.textAlign = 'center';
    g.textBaseline = 'middle';
    g.fillStyle = '#e2e8f0';
    g.font = '800 12px "JetBrains Mono", monospace';
    g.fillText('1P   2P', 256, 128);
    g.fillStyle = '#38bdf8';
    g.font = '700 10px "JetBrains Mono", monospace';
    g.fillText('SELECT', 256, 142);

    // Right: 8-way joystick compass ring + directional arrows around (384, 98)
    g.strokeStyle = '#14b8a6';
    g.lineWidth = 3;
    g.beginPath();
    g.arc(384, 98, 44, 0, Math.PI * 2);
    g.stroke();
    g.strokeStyle = 'rgba(245, 158, 11, 0.7)';
    g.lineWidth = 1.5;
    g.beginPath();
    g.arc(384, 98, 52, 0, Math.PI * 2);
    g.stroke();

    g.fillStyle = '#f59e0b';
    g.font = '900 13px "Inter", system-ui, sans-serif';
    g.fillText('▲', 384, 48);
    g.fillText('▼', 384, 148);
    g.fillText('◀', 328, 98);
    g.fillText('▶', 440, 98);

    // Bottom crisp stencil labels
    g.font = '800 14px "JetBrains Mono", monospace';
    g.fillStyle = '#fca5a5';
    g.fillText('★ FIRE ★', 128, 171);
    g.fillStyle = '#5eead4';
    g.fillText('JOYSTICK · AIM', 384, 171);

    // Chrome corner carriage bolts
    const bolts = [
      [20, 174],
      [492, 174],
      [20, 50],
      [492, 50],
    ];
    for (const [bx, by] of bolts) {
      g.fillStyle = '#cbd5e1';
      g.beginPath();
      g.arc(bx, by, 5, 0, Math.PI * 2);
      g.fill();
      g.strokeStyle = '#334155';
      g.lineWidth = 1.5;
      g.stroke();
    }
  });
}

function createKickplateDecal(): THREE.CanvasTexture {
  return makeCanvasTex(256, 256, (g) => {
    g.fillStyle = '#0d111a';
    g.fillRect(0, 0, 256, 256);

    // 80s retro diagonal graphic stripes on lower cabinet front
    const bands = [
      { col: '#14b8a6', y: 18, h: 12 },
      { col: '#f59e0b', y: 34, h: 10 },
      { col: '#ef4444', y: 48, h: 8 },
    ];
    for (const b of bands) {
      g.fillStyle = b.col;
      g.fillRect(10, b.y, 236, b.h);
    }

    // Subtle ribbed metallic lower grille
    g.fillStyle = '#182030';
    g.fillRect(18, 200, 220, 42);
    g.fillStyle = '#090c12';
    for (let y = 206; y < 238; y += 7) {
      g.fillRect(26, y, 204, 3);
    }
  });
}

function createAstronautPosterTexture(): THREE.CanvasTexture {
  return makeCanvasTex(256, 340, (g) => {
    const sky = g.createLinearGradient(0, 0, 0, 260);
    sky.addColorStop(0, '#04060d');
    sky.addColorStop(1, '#152a54');
    g.fillStyle = sky;
    g.fillRect(0, 0, 256, 340);

    const earth = g.createRadialGradient(128, 390, 60, 128, 390, 195);
    earth.addColorStop(0, '#93c5fd');
    earth.addColorStop(0.55, '#0284c7');
    earth.addColorStop(1, '#082f49');
    g.fillStyle = earth;
    g.beginPath();
    g.arc(128, 390, 195, 0, Math.PI * 2);
    g.fill();

    // Contoured astronaut silhouette
    g.save();
    g.translate(128, 152);
    g.rotate(-0.22);
    g.fillStyle = '#dce4ee';
    g.beginPath();
    g.roundRect(-16, -24, 32, 46, 8);
    g.roundRect(-27, -20, 12, 34, 5);
    g.roundRect(15, -20, 12, 34, 5);
    g.roundRect(-15, 22, 13, 34, 5);
    g.roundRect(2, 22, 13, 34, 5);
    g.fill();
    g.beginPath();
    g.arc(0, -40, 18, 0, Math.PI * 2);
    g.fill();
    g.fillStyle = '#d97706';
    g.beginPath();
    g.arc(2, -40, 11, 0, Math.PI * 2);
    g.fill();
    g.restore();
  });
}

function createDolphinsJerseyTexture(): THREE.CanvasTexture {
  return makeCanvasTex(192, 220, (g) => {
    g.fillStyle = '#cfd6de';
    g.fillRect(0, 0, 192, 220);
    g.fillStyle = '#eceff3';
    g.fillRect(42, 34, 108, 146);
    g.fillRect(18, 34, 28, 56);
    g.fillRect(146, 34, 28, 56);
    g.fillStyle = '#0d9488';
    g.font = 'italic 800 24px Georgia, serif';
    g.textAlign = 'center';
    g.fillText('Dolphins', 96, 86);
    g.fillStyle = '#ea580c';
    g.font = '700 13px "JetBrains Mono", monospace';
    g.fillText('FOOTBALL', 96, 112);
  });
}

function createWaiterTvTexture(): THREE.CanvasTexture {
  return makeCanvasTex(256, 192, (g) => {
    g.fillStyle = '#071420';
    g.fillRect(0, 0, 256, 192);
    g.fillStyle = '#0ea5e9';
    g.fillRect(14, 14, 228, 22);
    g.fillStyle = '#e0f2fe';
    g.font = '800 13px "JetBrains Mono", monospace';
    g.textAlign = 'center';
    g.fillText('CAFE 80s · AUTO-CHEF', 128, 29);
    g.fillStyle = '#38bdf8';
    g.beginPath();
    g.arc(128, 92, 30, 0, Math.PI * 2);
    g.fill();
    g.fillStyle = '#ec4899';
    g.fillRect(92, 128, 72, 46);
    g.fillStyle = 'rgba(0,0,0,0.32)';
    for (let y = 0; y < 192; y += 4) g.fillRect(0, y, 256, 2);
  });
}

function createPromptFloorTexture(): THREE.CanvasTexture {
  return makeCanvasTex(512, 128, (g) => {
    g.clearRect(0, 0, 512, 128);
    g.fillStyle = 'rgba(6, 14, 24, 0.88)';
    g.fillRect(12, 18, 488, 92);
    g.strokeStyle = '#34d399';
    g.lineWidth = 5;
    g.strokeRect(12, 18, 488, 92);
    g.fillStyle = '#86efac';
    g.font = '800 24px "JetBrains Mono", monospace';
    g.textAlign = 'center';
    g.textBaseline = 'middle';
    g.fillText(LORE_CONFIG.cafeArcade.floorPrompt, 256, 65);
  });
}

function createSculptedGuitar(bodyColor: number, x: number, y: number, z: number): THREE.Group {
  const g = new THREE.Group();
  g.position.set(x, y, z);

  const plaque = new THREE.Mesh(
    new RoundedBoxGeometry(1.16, 0.48, 0.04, 2, 0.015),
    new THREE.MeshStandardMaterial({ color: 0xcbd5e1, roughness: 0.45, transparent: true, opacity: 0.45 })
  );
  g.add(plaque);

  // Double-cutaway electric guitar silhouette via Shape + ExtrudeGeometry
  const shape = new THREE.Shape();
  shape.moveTo(-0.34, -0.08);
  shape.bezierCurveTo(-0.42, 0.06, -0.34, 0.16, -0.18, 0.12);
  shape.bezierCurveTo(-0.1, 0.15, -0.02, 0.14, 0.02, 0.06);
  shape.lineTo(0.02, -0.06);
  shape.bezierCurveTo(-0.04, -0.14, -0.14, -0.16, -0.24, -0.13);
  shape.bezierCurveTo(-0.32, -0.15, -0.38, -0.13, -0.34, -0.08);

  const bodyMat = new THREE.MeshStandardMaterial({ color: bodyColor, roughness: 0.35, metalness: 0.25 });
  const body = new THREE.Mesh(
    new THREE.ExtrudeGeometry(shape, { depth: 0.04, bevelEnabled: true, bevelSize: 0.008, bevelThickness: 0.008 }),
    bodyMat
  );
  body.position.set(0, 0, 0.02);
  g.add(body);

  const pickguard = new THREE.Mesh(
    new RoundedBoxGeometry(0.18, 0.12, 0.01, 2, 0.004),
    new THREE.MeshStandardMaterial({ color: 0xe2e8f0, roughness: 0.4 })
  );
  pickguard.position.set(-0.14, -0.01, 0.068);
  g.add(pickguard);

  const neck = new THREE.Mesh(
    new RoundedBoxGeometry(0.54, 0.048, 0.025, 2, 0.006),
    new THREE.MeshStandardMaterial({ color: 0xc59a68, roughness: 0.6 })
  );
  neck.position.set(0.24, 0, 0.036);
  g.add(neck);

  const headstock = new THREE.Mesh(new RoundedBoxGeometry(0.14, 0.075, 0.026, 2, 0.01), bodyMat);
  headstock.position.set(0.52, 0.01, 0.036);
  g.add(headstock);

  return g;
}

export function createCafe80sScene(crtTexture: THREE.CanvasTexture): Cafe80sScene {
  const root = new THREE.Group();

  // Calibrated mid-tone indoor materials (zero HDR bloom washout!)
  const wallMat = new THREE.MeshStandardMaterial({ color: 0xc2c8d0, roughness: 0.88, metalness: 0.02 });
  const tealWallMat = new THREE.MeshStandardMaterial({ color: 0x207078, roughness: 0.72, metalness: 0.05 });
  const turquoiseMat = new THREE.MeshStandardMaterial({ color: 0x28969e, roughness: 0.46, metalness: 0.06 });
  const yellowTrimMat = new THREE.MeshStandardMaterial({ color: 0xd9b343, roughness: 0.48, metalness: 0.1 });
  const blackBodyMat = new THREE.MeshStandardMaterial({ color: 0x11141b, roughness: 0.52, metalness: 0.16 });
  const chromeMat = new THREE.MeshStandardMaterial({ color: 0xbcc6d4, roughness: 0.28, metalness: 0.78 });
  const redAccentMat = new THREE.MeshStandardMaterial({ color: 0xc82534, roughness: 0.45, metalness: 0.12 });
  const pinkHoverMat = new THREE.MeshStandardMaterial({ color: 0xe63b84, roughness: 0.36, metalness: 0.15 });

  // =========================================================================
  // 1. FLOOR (Checkered tiles + wood strip under counter)
  // =========================================================================
  const floorTex = createCheckeredTileTexture();
  const floorMesh = new THREE.Mesh(
    new THREE.PlaneGeometry(10.8, 9.8),
    new THREE.MeshStandardMaterial({ map: floorTex, roughness: 0.56, metalness: 0.04 })
  );
  floorMesh.rotation.x = -Math.PI / 2;
  floorMesh.receiveShadow = true;
  root.add(floorMesh);

  const woodFloor = new THREE.Mesh(
    new THREE.PlaneGeometry(3.2, 9.8),
    new THREE.MeshStandardMaterial({ map: createWoodStripTexture(), roughness: 0.62 })
  );
  woodFloor.rotation.x = -Math.PI / 2;
  woodFloor.position.set(3.8, 0.004, 0);
  woodFloor.receiveShadow = true;
  root.add(woodFloor);

  // =========================================================================
  // 2. WALLS, ARCHED WINDOWS & 80s GALLERY DECOR
  // =========================================================================
  const backWall = new THREE.Mesh(new THREE.BoxGeometry(10.8, 3.9, 0.16), wallMat);
  backWall.position.set(0, 1.95, -4.98);
  backWall.receiveShadow = true;
  root.add(backWall);

  // Gold & black horizontal chair-rail stripe
  const goldRail = new THREE.Mesh(new THREE.BoxGeometry(10.8, 0.12, 0.04), yellowTrimMat);
  goldRail.position.set(0, 1.08, -4.89);
  root.add(goldRail);
  const darkBaseboard = new THREE.Mesh(new THREE.BoxGeometry(10.8, 0.18, 0.04), blackBodyMat);
  darkBaseboard.position.set(0, 0.09, -4.89);
  root.add(darkBaseboard);

  const rightWall = new THREE.Mesh(new THREE.BoxGeometry(0.16, 3.9, 9.8), tealWallMat);
  rightWall.position.set(5.48, 1.95, 0);
  root.add(rightWall);

  const ceiling = new THREE.Mesh(
    new THREE.PlaneGeometry(10.8, 9.8),
    new THREE.MeshStandardMaterial({ color: 0x9ab3bf, roughness: 0.92 })
  );
  ceiling.rotation.x = Math.PI / 2;
  ceiling.position.set(0, 3.9, 0);
  root.add(ceiling);

  // Left sunlit arched windows with Hill Valley 2015 horizon view (non-bloom!)
  const leftWallLower = new THREE.Mesh(new THREE.BoxGeometry(0.18, 1.0, 9.8), wallMat);
  leftWallLower.position.set(-5.48, 0.5, 0);
  root.add(leftWallLower);

  const horizonTex = loadForgedTexture('./assets/hill-valley-2015/horizon-2015.png');
  const winPaneMat = new THREE.MeshBasicMaterial({ map: horizonTex, color: 0xcfdbe6 });
  for (let i = 0; i < 3; i++) {
    const wz = -2.8 + i * 2.7;
    const pane = new THREE.Mesh(new THREE.PlaneGeometry(2.1, 2.35), winPaneMat);
    pane.rotation.y = Math.PI / 2;
    pane.position.set(-5.38, 2.28, wz);
    root.add(pane);

    const mullion = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.05, 2.5, 10), chromeMat);
    mullion.position.set(-5.35, 2.28, wz + 1.25);
    root.add(mullion);
  }

  // Back-wall gallery props
  const astroFrame = new THREE.Mesh(new RoundedBoxGeometry(1.16, 1.48, 0.05, 2, 0.015), blackBodyMat);
  astroFrame.position.set(-2.55, 2.1, -4.87);
  root.add(astroFrame);
  const astroArt = new THREE.Mesh(
    new THREE.PlaneGeometry(1.06, 1.38),
    new THREE.MeshBasicMaterial({ map: createAstronautPosterTexture() })
  );
  astroArt.position.set(-2.55, 2.1, -4.84);
  root.add(astroArt);

  const jerseyFrame = new THREE.Mesh(
    new THREE.PlaneGeometry(0.95, 1.1),
    new THREE.MeshBasicMaterial({ map: createDolphinsJerseyTexture() })
  );
  jerseyFrame.position.set(-2.55, 3.32, -4.87);
  root.add(jerseyFrame);

  // Sculpted Electric Guitars
  root.add(createSculptedGuitar(0x1d4ed8, -1.25, 2.25, -4.87));
  root.add(createSculptedGuitar(0x52606e, 2.55, 2.25, -4.87));

  // 5 Framed historical busts frieze near top of back wall
  const plaqueBgMat = new THREE.MeshStandardMaterial({ color: 0xbac0c8, roughness: 0.72 });
  const bustMat = new THREE.MeshStandardMaterial({ color: 0xd6b89c, roughness: 0.68 });
  for (let i = 0; i < 5; i++) {
    const px = -1.6 + i * 1.15;
    const plaque = new THREE.Mesh(new RoundedBoxGeometry(0.42, 0.56, 0.04, 2, 0.01), plaqueBgMat);
    plaque.position.set(px, 3.28, -4.87);
    root.add(plaque);
    const bustHead = new THREE.Mesh(new THREE.SphereGeometry(0.105, 12, 10), bustMat);
    bustHead.scale.set(0.88, 1.1, 0.92);
    bustHead.position.set(px, 3.35, -4.8);
    root.add(bustHead);
    const bustShoulders = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.13, 0.11, 12), bustMat);
    bustShoulders.position.set(px, 3.2, -4.82);
    root.add(bustShoulders);
  }

  // Right Auto-Chef CRT TV
  const waiterTv = new THREE.Group();
  waiterTv.position.set(4.1, 2.9, -4.45);
  waiterTv.rotation.y = -0.35;
  waiterTv.add(new THREE.Mesh(new RoundedBoxGeometry(0.76, 0.58, 0.48, 3, 0.04), blackBodyMat));
  const tvScreen = new THREE.Mesh(
    new THREE.PlaneGeometry(0.62, 0.44),
    new THREE.MeshBasicMaterial({ map: createWaiterTvTexture() })
  );
  tvScreen.position.set(0, 0, 0.245);
  waiterTv.add(tvScreen);
  root.add(waiterTv);

  // =========================================================================
  // 3. LEFT MEMPHIS GEOMETRIC SCULPTURE / DIVIDER
  // =========================================================================
  const memphis = new THREE.Group();
  memphis.position.set(-1.35, 0, -3.55);
  root.add(memphis);

  const memPole = new THREE.Mesh(new THREE.CylinderGeometry(0.036, 0.036, 3.9, 12), blackBodyMat);
  memPole.position.set(0, 1.95, 0);
  memPole.castShadow = true;
  memphis.add(memPole);

  const memCrescent = new THREE.Mesh(new THREE.TorusGeometry(0.54, 0.085, 12, 28, Math.PI), yellowTrimMat);
  memCrescent.position.set(0.05, 2.24, 0);
  memCrescent.rotation.z = -Math.PI / 2;
  memphis.add(memCrescent);

  const pinkMat = new THREE.MeshStandardMaterial({ color: 0xe63b84, roughness: 0.45 });
  for (let i = 0; i < 3; i++) {
    const tri = new THREE.Mesh(new THREE.ConeGeometry(0.11, 0.22, 3), pinkMat);
    tri.position.set(0.45 - i * 0.08, 2.66 - i * 0.42, 0.04);
    tri.rotation.z = -0.8;
    memphis.add(tri);
  }
  const memDisc = new THREE.Mesh(new THREE.CylinderGeometry(0.14, 0.14, 0.06, 18), blackBodyMat);
  memDisc.rotation.x = Math.PI / 2;
  memDisc.position.set(0.28, 2.02, 0.04);
  memphis.add(memDisc);

  const redSculpt = new THREE.Mesh(new RoundedBoxGeometry(0.42, 0.3, 0.36, 3, 0.03), redAccentMat);
  redSculpt.position.set(-0.08, 1.15, 0);
  redSculpt.castShadow = true;
  memphis.add(redSculpt);

  // =========================================================================
  // 4. LEFT SCULPTED TURQUOISE DINER BOOTHS + HOVERBOARD & ALMANAC
  // =========================================================================
  const confettiTex = createConfettiTableTexture();
  const tableTopMat = new THREE.MeshStandardMaterial({ map: confettiTex, roughness: 0.42 });
  for (let b = 0; b < 3; b++) {
    const bz = -2.6 + b * 2.2;
    const seatBack = new THREE.Mesh(new RoundedBoxGeometry(1.45, 1.02, 0.2, 4, 0.06), turquoiseMat);
    seatBack.position.set(-3.9, 0.56, bz - 0.58);
    seatBack.castShadow = true;
    root.add(seatBack);

    const bolster = new THREE.Mesh(new THREE.CylinderGeometry(0.07, 0.07, 1.44, 12), turquoiseMat);
    bolster.rotation.z = Math.PI / 2;
    bolster.position.set(-3.9, 1.07, bz - 0.58);
    root.add(bolster);

    const seatCush = new THREE.Mesh(new RoundedBoxGeometry(1.45, 0.36, 0.56, 4, 0.06), turquoiseMat);
    seatCush.position.set(-3.9, 0.22, bz - 0.24);
    root.add(seatCush);

    const tableTop = new THREE.Mesh(new RoundedBoxGeometry(1.32, 0.065, 0.82, 3, 0.025), tableTopMat);
    tableTop.position.set(-3.82, 0.76, bz + 0.46);
    tableTop.castShadow = true;
    root.add(tableTop);

    const tableLeg = new THREE.Mesh(new THREE.CylinderGeometry(0.055, 0.14, 0.74, 14), chromeMat);
    tableLeg.position.set(-3.82, 0.37, bz + 0.46);
    root.add(tableLeg);
  }

  // Pink 2015 Hoverboard resting against front booth
  const hoverboard = new THREE.Group();
  hoverboard.position.set(-2.78, 0.42, 1.65);
  hoverboard.rotation.set(0.22, 0.45, -0.28);
  const hbDeck = new THREE.Mesh(new RoundedBoxGeometry(0.24, 0.78, 0.045, 3, 0.018), pinkHoverMat);
  hbDeck.castShadow = true;
  hoverboard.add(hbDeck);
  for (const p of [-1, 1]) {
    const pad = new THREE.Mesh(new THREE.CylinderGeometry(0.085, 0.085, 0.03, 16), chromeMat);
    pad.rotation.x = Math.PI / 2;
    pad.position.set(0, p * 0.22, -0.025);
    hoverboard.add(pad);
  }
  root.add(hoverboard);

  // =========================================================================
  // 5. RIGHT CURVED DINER COUNTER, LATHE GLASS CAKE DOME & STOOLS
  // =========================================================================
  const counterBase = new THREE.Mesh(new RoundedBoxGeometry(1.55, 0.96, 5.4, 4, 0.08), blackBodyMat);
  counterBase.position.set(3.55, 0.48, -0.15);
  counterBase.castShadow = true;
  counterBase.receiveShadow = true;
  root.add(counterBase);

  const counterStripeRed = new THREE.Mesh(new THREE.BoxGeometry(0.04, 0.22, 5.26), redAccentMat);
  counterStripeRed.position.set(2.77, 0.54, -0.15);
  root.add(counterStripeRed);

  const counterStripeYel = new THREE.Mesh(new THREE.BoxGeometry(0.045, 0.07, 5.26), yellowTrimMat);
  counterStripeYel.position.set(2.77, 0.7, -0.15);
  root.add(counterStripeYel);

  const counterTop = new THREE.Mesh(
    new RoundedBoxGeometry(1.82, 0.075, 5.58, 3, 0.03),
    new THREE.MeshStandardMaterial({ color: 0xcfd6de, roughness: 0.34, metalness: 0.12 })
  );
  counterTop.position.set(3.42, 0.99, -0.15);
  counterTop.castShadow = true;
  root.add(counterTop);

  // Sculpted LatheGeometry Clear Glass Cake Dome
  const domePts = [
    new THREE.Vector2(0.34, 0.0),
    new THREE.Vector2(0.32, 0.16),
    new THREE.Vector2(0.24, 0.3),
    new THREE.Vector2(0.06, 0.35),
    new THREE.Vector2(0.04, 0.39),
    new THREE.Vector2(0.0, 0.39),
  ];
  const cakeDome = new THREE.Mesh(
    new THREE.LatheGeometry(domePts, 24),
    new THREE.MeshStandardMaterial({
      color: 0xdbeafe,
      transparent: true,
      opacity: 0.38,
      roughness: 0.12,
      metalness: 0.1,
    })
  );
  cakeDome.position.set(3.08, 1.03, -1.45);
  root.add(cakeDome);

  // Turquoise & Yellow S-Frame Counter Stools
  for (let s = 0; s < 3; s++) {
    const sz = -2.2 + s * 1.25;
    const stool = new THREE.Group();
    stool.position.set(2.12, 0, sz);

    const ped = new THREE.Mesh(new THREE.CylinderGeometry(0.045, 0.11, 0.62, 14), chromeMat);
    ped.position.set(0, 0.31, 0);
    stool.add(ped);

    const seat = new THREE.Mesh(new THREE.CylinderGeometry(0.22, 0.22, 0.08, 20), blackBodyMat);
    seat.position.set(0, 0.64, 0);
    seat.castShadow = true;
    stool.add(seat);

    const sStrut = new THREE.Mesh(new RoundedBoxGeometry(0.055, 0.42, 0.055, 2, 0.015), yellowTrimMat);
    sStrut.position.set(-0.18, 0.85, 0);
    sStrut.rotation.z = 0.18;
    stool.add(sStrut);

    const backPad = new THREE.Mesh(new RoundedBoxGeometry(0.11, 0.22, 0.44, 4, 0.04), turquoiseMat);
    backPad.position.set(-0.22, 1.03, 0);
    stool.add(backPad);

    root.add(stool);
  }

  // =========================================================================
  // 6. CENTERPIECE: CONTOURED 3D NINTENDO WILD GUNMAN CABINET
  // =========================================================================
  const cabinetGroup = new THREE.Group();
  cabinetGroup.position.set(0, 0, -4.25);
  root.add(cabinetGroup);

  // Side-profile ExtrudeGeometry for authentic arcade cabinet silhouette
  const cabShape = new THREE.Shape();
  cabShape.moveTo(-0.37, 0);
  cabShape.lineTo(0.37, 0);
  cabShape.lineTo(0.37, 0.89);
  cabShape.lineTo(0.46, 0.92);
  cabShape.lineTo(0.46, 0.96);
  cabShape.lineTo(0.28, 1.01);
  cabShape.lineTo(0.28, 1.56);
  cabShape.lineTo(0.41, 1.66);
  cabShape.lineTo(0.41, 1.84);
  cabShape.lineTo(-0.37, 1.84);
  cabShape.closePath();

  const cabBodyGeo = new THREE.ExtrudeGeometry(cabShape, {
    depth: 0.84,
    bevelEnabled: true,
    bevelSize: 0.012,
    bevelThickness: 0.012,
  });
  // Rotate so profile is in YZ plane and width (0.84) spans X in [-0.42, 0.42]
  cabBodyGeo.rotateY(-Math.PI * 0.5);
  cabBodyGeo.translate(0.42, 0, 0);

  const cabChassis = new THREE.Mesh(cabBodyGeo, blackBodyMat);
  cabChassis.castShadow = true;
  cabChassis.receiveShadow = true;
  cabinetGroup.add(cabChassis);

  // Vibrant 80s arcade red T-molding trim strips along front edges + chrome accent
  const tMoldMat = new THREE.MeshStandardMaterial({ color: 0xdc2626, roughness: 0.34, metalness: 0.14 });
  const creamTrimMat = new THREE.MeshStandardMaterial({ color: 0xe2e8f0, roughness: 0.4 });
  for (const side of [-1, 1]) {
    const lowerTrim = new THREE.Mesh(new RoundedBoxGeometry(0.026, 0.91, 0.032, 2, 0.008), tMoldMat);
    lowerTrim.position.set(side * 0.422, 0.455, 0.376);
    cabinetGroup.add(lowerTrim);

    const upperTrim = new THREE.Mesh(new RoundedBoxGeometry(0.026, 0.58, 0.032, 2, 0.008), tMoldMat);
    upperTrim.position.set(side * 0.422, 1.32, 0.286);
    cabinetGroup.add(upperTrim);

    const marqueeSideTrim = new THREE.Mesh(new RoundedBoxGeometry(0.026, 0.22, 0.032, 2, 0.008), tMoldMat);
    marqueeSideTrim.position.set(side * 0.422, 1.73, 0.412);
    cabinetGroup.add(marqueeSideTrim);
  }

  // Chrome retainer strips framing the marquee top & bottom
  const marqueeTopBar = new THREE.Mesh(new THREE.BoxGeometry(0.82, 0.016, 0.02), chromeMat);
  marqueeTopBar.position.set(0, 1.825, 0.425);
  cabinetGroup.add(marqueeTopBar);
  const marqueeBotBar = new THREE.Mesh(new THREE.BoxGeometry(0.82, 0.016, 0.02), chromeMat);
  marqueeBotBar.position.set(0, 1.615, 0.425);
  cabinetGroup.add(marqueeBotBar);

  // Illuminated 80s WILD GUNMAN Marquee (calibrated non-blooming brightness)
  const marqueeFace = new THREE.Mesh(
    new THREE.PlaneGeometry(0.8, 0.2),
    new THREE.MeshBasicMaterial({ map: createMarqueeTexture() })
  );
  marqueeFace.position.set(0, 1.72, 0.426);
  cabinetGroup.add(marqueeFace);

  // Top props: Sculpted American Football & Mug
  const football = new THREE.Mesh(
    new THREE.SphereGeometry(0.11, 16, 12),
    new THREE.MeshStandardMaterial({ color: 0x6b3618, roughness: 0.72 })
  );
  football.scale.set(1.55, 0.9, 0.9);
  football.position.set(0.15, 1.93, 0.08);
  football.rotation.y = 0.25;
  cabinetGroup.add(football);

  const mug = new THREE.Mesh(new THREE.CylinderGeometry(0.044, 0.04, 0.095, 14), creamTrimMat);
  mug.position.set(-0.22, 1.89, 0.14);
  cabinetGroup.add(mug);

  // Recessed 80s Artwork CRT Bezel + Convex 16:10 CRT Monitor (0.72m x 0.45m)
  const bezel = new THREE.Mesh(
    new RoundedBoxGeometry(0.8, 0.56, 0.04, 3, 0.014),
    new THREE.MeshStandardMaterial({ color: 0x0b0f19, roughness: 0.6 })
  );
  bezel.position.set(0, 1.315, 0.305);
  bezel.rotation.x = -0.06;
  cabinetGroup.add(bezel);

  const bezelArt = new THREE.Mesh(
    new THREE.PlaneGeometry(0.79, 0.55),
    new THREE.MeshBasicMaterial({ map: createBezelTexture() })
  );
  bezelArt.position.set(0, 1.315, 0.328);
  bezelArt.rotation.x = -0.06;
  cabinetGroup.add(bezelArt);

  const crtGeo = new THREE.PlaneGeometry(0.72, 0.45, 16, 12);
  const posAttr = crtGeo.attributes.position;
  for (let i = 0; i < posAttr.count; i++) {
    const nx = posAttr.getX(i) / 0.36;
    const ny = posAttr.getY(i) / 0.225;
    const bulge = 0.016 * (1 - nx * nx) * (1 - ny * ny);
    posAttr.setZ(i, Math.max(0, bulge));
  }
  crtGeo.computeVertexNormals();

  const crtMesh = new THREE.Mesh(
    crtGeo,
    new THREE.MeshBasicMaterial({ map: crtTexture, toneMapped: false })
  );
  crtMesh.position.set(0, 1.31, 0.338);
  crtMesh.rotation.x = -0.06;
  cabinetGroup.add(crtMesh);

  // =========================================================================
  // 7. ANGLED CONTROL DECK: ANIMATED 3D JOYSTICK (PALANCA) + RED FIRE BUTTON
  // =========================================================================
  const deckGroup = new THREE.Group();
  deckGroup.position.set(0, 0.995, 0.39);
  deckGroup.rotation.x = 0.17;
  cabinetGroup.add(deckGroup);

  const deckBaseTrim = new THREE.Mesh(
    new RoundedBoxGeometry(0.84, 0.034, 0.25, 3, 0.01),
    new THREE.MeshStandardMaterial({ color: 0xdc2626, roughness: 0.36, metalness: 0.14 })
  );
  deckGroup.add(deckBaseTrim);

  // Front chrome bumper lip on the control deck
  const deckFrontChrome = new THREE.Mesh(new THREE.BoxGeometry(0.82, 0.014, 0.012), chromeMat);
  deckFrontChrome.position.set(0, 0.002, 0.126);
  deckGroup.add(deckFrontChrome);

  const deckPanel = new THREE.Mesh(
    new RoundedBoxGeometry(0.78, 0.022, 0.22, 3, 0.008),
    new THREE.MeshStandardMaterial({ map: createControlPanelDecal(), roughness: 0.38 })
  );
  deckPanel.position.set(0, 0.015, 0);
  deckGroup.add(deckPanel);

  // Left-Center: Animated 3D 80s Red Fire Button with amber bezel ring
  const fireOuterRing = new THREE.Mesh(new THREE.CylinderGeometry(0.053, 0.056, 0.01, 20), yellowTrimMat);
  fireOuterRing.position.set(-0.19, 0.028, 0);
  deckGroup.add(fireOuterRing);

  const fireCollar = new THREE.Mesh(new THREE.CylinderGeometry(0.045, 0.048, 0.016, 18), blackBodyMat);
  fireCollar.position.set(-0.19, 0.032, 0);
  deckGroup.add(fireCollar);

  const fireButtonMesh = new THREE.Mesh(
    new THREE.CylinderGeometry(0.036, 0.04, 0.028, 18),
    new THREE.MeshStandardMaterial({ color: 0xef4444, roughness: 0.22, metalness: 0.14 })
  );
  fireButtonMesh.position.set(-0.19, 0.04, 0);
  deckGroup.add(fireButtonMesh);

  // Center 1P / 2P classic white arcade pushbuttons
  for (const bx of [-0.028, 0.028]) {
    const collar = new THREE.Mesh(new THREE.CylinderGeometry(0.017, 0.019, 0.01, 14), blackBodyMat);
    collar.position.set(bx, 0.03, -0.02);
    deckGroup.add(collar);
    const sb = new THREE.Mesh(new THREE.CylinderGeometry(0.013, 0.013, 0.016, 14), creamTrimMat);
    sb.position.set(bx, 0.035, -0.02);
    deckGroup.add(sb);
  }

  // Right-Center: Animated 3D 80s Ball-Top Joystick (Palanca)
  const dustTrim = new THREE.Mesh(new THREE.CylinderGeometry(0.058, 0.06, 0.008, 20), yellowTrimMat);
  dustTrim.position.set(0.19, 0.028, 0);
  deckGroup.add(dustTrim);

  const dustWasher = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.053, 0.012, 18), blackBodyMat);
  dustWasher.position.set(0.19, 0.032, 0);
  deckGroup.add(dustWasher);

  const joystickPivot = new THREE.Group();
  joystickPivot.position.set(0.19, 0.036, 0);
  deckGroup.add(joystickPivot);

  const stickShaft = new THREE.Mesh(new THREE.CylinderGeometry(0.012, 0.012, 0.078, 12), chromeMat);
  stickShaft.position.set(0, 0.04, 0);
  joystickPivot.add(stickShaft);

  const stickKnob = new THREE.Mesh(
    new THREE.SphereGeometry(0.033, 18, 14),
    new THREE.MeshStandardMaterial({ color: 0xef4444, roughness: 0.18, metalness: 0.18 })
  );
  stickKnob.position.set(0, 0.086, 0);
  joystickPivot.add(stickKnob);

  // Lower front 80s striped kickplate + dual illuminated 25¢ coin doors
  const kickplate = new THREE.Mesh(
    new THREE.PlaneGeometry(0.76, 0.84),
    new THREE.MeshBasicMaterial({ map: createKickplateDecal() })
  );
  kickplate.position.set(0, 0.45, 0.384);
  cabinetGroup.add(kickplate);

  const coinAmberMat = new THREE.MeshBasicMaterial({ color: 0xf59e0b });
  for (const cx of [-0.125, 0.125]) {
    const plate = new THREE.Mesh(new RoundedBoxGeometry(0.13, 0.21, 0.026, 2, 0.008), chromeMat);
    plate.position.set(cx, 0.52, 0.39);
    cabinetGroup.add(plate);
    const reject = new THREE.Mesh(new THREE.BoxGeometry(0.044, 0.036, 0.032), coinAmberMat);
    reject.position.set(cx, 0.54, 0.398);
    cabinetGroup.add(reject);
    const chute = new THREE.Mesh(new THREE.BoxGeometry(0.056, 0.045, 0.028), blackBodyMat);
    chute.position.set(cx, 0.46, 0.396);
    cabinetGroup.add(chute);
  }

  // =========================================================================
  // 8. FLOOR APPROACH PROMPT RING
  // =========================================================================
  const promptGroup = new THREE.Group();
  promptGroup.position.set(0, 0.014, -2.95);
  root.add(promptGroup);

  const ringMesh = new THREE.Mesh(
    new THREE.RingGeometry(0.48, 0.58, 36),
    new THREE.MeshBasicMaterial({
      color: 0x22c55e,
      side: THREE.DoubleSide,
      transparent: true,
      opacity: 0.85,
    })
  );
  ringMesh.rotation.x = -Math.PI / 2;
  promptGroup.add(ringMesh);

  const floorSign = new THREE.Mesh(
    new THREE.PlaneGeometry(1.5, 0.375),
    new THREE.MeshBasicMaterial({
      map: createPromptFloorTexture(),
      transparent: true,
    })
  );
  floorSign.rotation.x = -Math.PI / 2;
  floorSign.position.set(0, 0.004, 0.72);
  promptGroup.add(floorSign);

  // Colliders for smooth 3D sliding navigation
  const colliders: ObstacleBox[] = [
    { minX: -5.4, maxX: -2.4, minZ: -3.9, maxZ: 3.1 }, // Left diner booths
    { minX: -1.78, maxX: -0.92, minZ: -3.92, maxZ: -3.18 }, // Memphis geometric column
    { minX: 1.75, maxX: 5.4, minZ: -3.3, maxZ: 3.1 }, // Right counter + stools
    { minX: -0.58, maxX: 0.58, minZ: -4.8, maxZ: -3.55 }, // Wild Gunman arcade cabinet
  ];

  return {
    root,
    floorMesh,
    cabinetGroup,
    crtMesh,
    joystickPivot,
    fireButtonMesh,
    promptGroup,
    colliders,
    update(_dt: number, t: number, inCabinet: boolean, joyX: number, joyY: number, firePress: number): void {
      promptGroup.visible = !inCabinet;
      if (promptGroup.visible) {
        const s = 1 + Math.sin(t * 4.2) * 0.07;
        ringMesh.scale.set(s, s, 1);
      }
      // Tilt physical 3D joystick ("palanca")
      joystickPivot.rotation.x = joyY * 0.44;
      joystickPivot.rotation.z = -joyX * 0.44;
      // Depress physical 3D fire button
      fireButtonMesh.position.y = 0.04 - firePress * 0.011;
    },
  };
}
