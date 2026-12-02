import * as THREE from 'three';
import { LORE_CONFIG, type EraConfig } from '../config/lore.config';
import { U } from '../core/math';
import { ERAS } from '../core/state';
import { renderer } from './renderer';

const maxAniso = Math.min(8, renderer.capabilities.getMaxAnisotropy());

function makeCanvas(w: number, h: number): [HTMLCanvasElement, CanvasRenderingContext2D] {
  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  return [c, c.getContext('2d')!];
}

function canvasTex(
  c: HTMLCanvasElement,
  { srgb = true, repeat = null }: { srgb?: boolean; repeat?: [number, number] | null } = {}
): THREE.CanvasTexture {
  const t = new THREE.CanvasTexture(c);
  if (srgb) t.colorSpace = THREE.SRGBColorSpace;
  if (repeat) {
    t.wrapS = t.wrapT = THREE.RepeatWrapping;
    t.repeat.set(repeat[0], repeat[1]);
  }
  t.anisotropy = maxAniso;
  return t;
}

function radialTex(stops: Array<[number, string]>, size = 128): THREE.CanvasTexture {
  const [c, g] = makeCanvas(size, size);
  const h = size / 2;
  const gr = g.createRadialGradient(h, h, 0, h, h, h);
  stops.forEach(([o, col]) => gr.addColorStop(o, col));
  g.fillStyle = gr;
  g.fillRect(0, 0, size, size);
  return canvasTex(c);
}

/** Creates a dynamic license plate texture driven by LORE_CONFIG. */
export function createPlateTexture(stateLabel: string, plateText: string): THREE.CanvasTexture {
  const [c, g] = makeCanvas(256, 128);
  g.fillStyle = '#f8fafc';
  g.fillRect(0, 0, 256, 128);
  g.strokeStyle = '#334155';
  g.lineWidth = 6;
  g.strokeRect(3, 3, 250, 122);
  g.fillStyle = '#ea580c';
  g.fillRect(6, 6, 244, 28);
  g.fillStyle = '#ffffff';
  g.font = '700 15px "JetBrains Mono", monospace';
  g.textAlign = 'center';
  g.fillText(stateLabel, 128, 25);
  g.fillStyle = '#0f172a';
  g.font = '900 44px "JetBrains Mono", monospace';
  g.fillText(plateText, 128, 92);
  return canvasTex(c);
}

/** Creates a metallic front grille badge texture driven by LORE_CONFIG. */
export function createGrilleBadgeTexture(badgeText: string): THREE.CanvasTexture {
  const [c, g] = makeCanvas(256, 96);
  g.fillStyle = '#0b1019';
  g.fillRect(0, 0, 256, 96);
  g.strokeStyle = '#64748b';
  g.lineWidth = 4;
  g.strokeRect(4, 4, 248, 88);
  g.fillStyle = '#e2e8f0';
  g.font = '900 42px "JetBrains Mono", monospace';
  g.textAlign = 'center';
  g.textBaseline = 'middle';
  g.fillText(badgeText, 128, 50);
  return canvasTex(c);
}

export const TEX = {
  soft: radialTex([
    [0, 'rgba(255,255,255,1)'],
    [0.22, 'rgba(255,255,255,0.65)'],
    [0.55, 'rgba(255,255,255,0.14)'],
    [1, 'rgba(255,255,255,0)'],
  ]),
  pool: radialTex([
    [0, 'rgba(255,255,255,0.9)'],
    [0.4, 'rgba(255,255,255,0.35)'],
    [1, 'rgba(255,255,255,0)'],
  ]),
  smoke: (() => {
    const [c, g] = makeCanvas(128, 128);
    for (let i = 0; i < 26; i++) {
      const x = 64 + U.rand(-26, 26);
      const y = 64 + U.rand(-26, 26);
      const r = U.rand(14, 34);
      const gr = g.createRadialGradient(x, y, 0, x, y, r);
      gr.addColorStop(0, 'rgba(255,255,255,0.22)');
      gr.addColorStop(1, 'rgba(255,255,255,0)');
      g.fillStyle = gr;
      g.beginPath();
      g.arc(x, y, r, 0, Math.PI * 2);
      g.fill();
    }
    g.globalCompositeOperation = 'destination-in';
    const m = g.createRadialGradient(64, 64, 20, 64, 64, 64);
    m.addColorStop(0, 'rgba(0,0,0,1)');
    m.addColorStop(1, 'rgba(0,0,0,0)');
    g.fillStyle = m;
    g.fillRect(0, 0, 128, 128);
    return canvasTex(c);
  })(),
  streak: (() => {
    const [c, g] = makeCanvas(512, 64);
    const gh = g.createLinearGradient(0, 0, 512, 0);
    gh.addColorStop(0, 'rgba(255,255,255,0)');
    gh.addColorStop(0.35, 'rgba(255,255,255,0.25)');
    gh.addColorStop(0.5, 'rgba(255,255,255,1)');
    gh.addColorStop(0.65, 'rgba(255,255,255,0.25)');
    gh.addColorStop(1, 'rgba(255,255,255,0)');
    g.fillStyle = gh;
    g.fillRect(0, 0, 512, 64);
    g.globalCompositeOperation = 'destination-in';
    const gv = g.createLinearGradient(0, 0, 0, 64);
    gv.addColorStop(0, 'rgba(0,0,0,0)');
    gv.addColorStop(0.5, 'rgba(0,0,0,1)');
    gv.addColorStop(1, 'rgba(0,0,0,0)');
    g.fillStyle = gv;
    g.fillRect(0, 0, 512, 64);
    return canvasTex(c);
  })(),
  reflect: (() => {
    const [c, g] = makeCanvas(64, 256);
    const gv = g.createLinearGradient(0, 0, 0, 256);
    gv.addColorStop(0, 'rgba(255,255,255,0.95)');
    gv.addColorStop(0.25, 'rgba(255,255,255,0.4)');
    gv.addColorStop(1, 'rgba(255,255,255,0)');
    g.fillStyle = gv;
    g.fillRect(0, 0, 64, 256);
    g.globalCompositeOperation = 'destination-in';
    const gh = g.createLinearGradient(0, 0, 64, 0);
    gh.addColorStop(0, 'rgba(0,0,0,0)');
    gh.addColorStop(0.5, 'rgba(0,0,0,1)');
    gh.addColorStop(1, 'rgba(0,0,0,0)');
    g.fillStyle = gh;
    g.fillRect(0, 0, 64, 256);
    return canvasTex(c);
  })(),
  brushed: (() => {
    const [c, g] = makeCanvas(512, 512);
    g.fillStyle = '#c8ced6';
    g.fillRect(0, 0, 512, 512);
    for (let y = 0; y < 512; y++) {
      const v = 180 + Math.floor(Math.random() * 55);
      g.fillStyle = `rgba(${v},${v + 3},${v + 8},0.35)`;
      g.fillRect(0, y, 512, 1);
    }
    return canvasTex(c, { repeat: [1, 1] });
  })(),
  asphalt: (() => {
    const [c, g] = makeCanvas(512, 512);
    g.fillStyle = '#3a3d43';
    g.fillRect(0, 0, 512, 512);
    for (let i = 0; i < 14000; i++) {
      const l = 30 + Math.floor(Math.random() * 60);
      g.fillStyle = `rgba(${l},${l + 2},${l + 5},0.55)`;
      g.fillRect(Math.random() * 512, Math.random() * 512, 1 + Math.random() * 2, 1 + Math.random() * 2);
    }
    g.strokeStyle = 'rgba(10,10,12,0.55)';
    g.lineWidth = 1.2;
    for (let k = 0; k < 9; k++) {
      let x = Math.random() * 512;
      let y = Math.random() * 512;
      g.beginPath();
      g.moveTo(x, y);
      for (let s = 0; s < 14; s++) {
        x += U.rand(-14, 14);
        y += U.rand(-14, 14);
        g.lineTo(x, y);
      }
      g.stroke();
    }
    [150, 360].forEach((x) => {
      g.fillStyle = 'rgba(20,20,24,0.18)';
      g.fillRect(x - 30, 0, 60, 512);
    });
    return canvasTex(c, { repeat: [3, 46] });
  })(),
  puddles: (() => {
    const [c, g] = makeCanvas(512, 512);
    g.fillStyle = 'rgb(205,205,205)';
    g.fillRect(0, 0, 512, 512);
    for (let i = 0; i < 46; i++) {
      const x = Math.random() * 512;
      const y = Math.random() * 512;
      const r = U.rand(12, 60);
      const gr = g.createRadialGradient(x, y, 0, x, y, r);
      gr.addColorStop(0, 'rgba(18,18,18,1)');
      gr.addColorStop(0.7, 'rgba(18,18,18,0.85)');
      gr.addColorStop(1, 'rgba(18,18,18,0)');
      g.fillStyle = gr;
      g.beginPath();
      g.ellipse(x, y, r, r * U.rand(0.35, 0.8), Math.random() * Math.PI, 0, Math.PI * 2);
      g.fill();
    }
    return canvasTex(c, { srgb: false, repeat: [2, 18] });
  })(),
  windows: (() => {
    const [c, g] = makeCanvas(256, 256);
    g.fillStyle = '#000';
    g.fillRect(0, 0, 256, 256);
    const cols = 8;
    const rows = 8;
    const cw = 256 / cols;
    const rh = 256 / rows;
    for (let r = 0; r < rows; r++) {
      const floorOn = Math.random() < 0.85;
      for (let k = 0; k < cols; k++) {
        const lit = floorOn && Math.random() < 0.42;
        const v = lit ? U.rand(0.45, 1) : U.rand(0.0, 0.05);
        const warm = Math.random() < 0.5 ? 1 : 0.85;
        g.fillStyle = `rgb(${Math.floor(255 * v)},${Math.floor(255 * v * 0.96)},${Math.floor(255 * v * warm)})`;
        g.fillRect(k * cw + 4, r * rh + 5, cw - 8, rh - 9);
        if (lit && Math.random() < 0.3) {
          g.fillStyle = 'rgba(0,0,0,0.6)';
          g.fillRect(k * cw + 4, r * rh + 5, (cw - 8) * U.rand(0.2, 0.6), rh - 9);
        }
      }
    }
    return canvasTex(c, { repeat: [1, 1] });
  })(),
  plate: createPlateTexture(LORE_CONFIG.plateState, LORE_CONFIG.plateText),
  grilleBadge: createGrilleBadgeTexture(LORE_CONFIG.grilleBadge),
};

/** Procedural panoramic skyline backdrop per era (zero external assets or brand names). */
export function makeBackdrop(era: EraConfig): THREE.CanvasTexture {
  const [c, g] = makeCanvas(2048, 512);
  const P = era.backdrop;
  const haze = g.createLinearGradient(0, 230, 0, 512);
  haze.addColorStop(0, 'rgba(0,0,0,0)');
  haze.addColorStop(1, P.haze);
  g.fillStyle = haze;
  g.fillRect(0, 230, 2048, 282);

  function skyline(
    color: string,
    minH: number,
    maxH: number,
    litProb: number,
    wMin = 30,
    wMax = 90,
    roof: 'flat' | 'gable' = 'flat'
  ): void {
    let x = -10;
    while (x < 2060) {
      const w = U.rand(wMin, wMax);
      const h = U.rand(minH, maxH);
      g.fillStyle = color;
      g.fillRect(x, 512 - h, w, h);
      if (roof === 'gable') {
        g.beginPath();
        g.moveTo(x - 3, 512 - h);
        g.lineTo(x + w * 0.5, 512 - h - 18);
        g.lineTo(x + w + 3, 512 - h);
        g.fill();
      }
      for (let yy = 512 - h + 8; yy < 505; yy += 9) {
        for (let xx = x + 4; xx < x + w - 4; xx += 7) {
          if (Math.random() < litProb) {
            g.fillStyle = P.lit;
            g.globalAlpha = U.rand(0.35, 0.95);
            g.fillRect(xx, yy, 3, 4);
            g.globalAlpha = 1;
          }
        }
      }
      x += w + U.rand(0, 8);
    }
  }

  const L = era.landmarkType;
  if (L === 'canyon_viaduct') {
    // Western arid mesas & timber railway trestle bridge
    g.fillStyle = P.far;
    g.beginPath();
    g.moveTo(0, 512);
    g.lineTo(0, 310);
    g.lineTo(220, 290);
    g.lineTo(360, 380);
    g.lineTo(540, 240);
    g.lineTo(740, 240);
    g.lineTo(860, 420);
    g.lineTo(1220, 420);
    g.lineTo(1360, 210);
    g.lineTo(1680, 210);
    g.lineTo(1820, 340);
    g.lineTo(2048, 300);
    g.lineTo(2048, 512);
    g.closePath();
    g.fill();

    // Timber viaduct trestle across the gorge
    g.fillStyle = P.near;
    g.fillRect(680, 300, 740, 14);
    g.strokeStyle = '#2d140a';
    g.lineWidth = 4;
    for (let x = 710; x <= 1390; x += 56) {
      g.beginPath();
      g.moveTo(x, 314);
      g.lineTo(x - 16, 512);
      g.moveTo(x + 28, 314);
      g.lineTo(x + 44, 512);
      g.moveTo(x - 6, 390);
      g.lineTo(x + 34, 440);
      g.moveTo(x + 34, 390);
      g.lineTo(x - 6, 440);
      g.stroke();
    }
    const sun = g.createRadialGradient(1040, 340, 10, 1040, 340, 220);
    sun.addColorStop(0, 'rgba(255, 196, 120, 0.55)');
    sun.addColorStop(1, 'rgba(255, 120, 40, 0)');
    g.fillStyle = sun;
    g.beginPath();
    g.arc(1040, 340, 220, 0, Math.PI * 2);
    g.fill();
  } else if (L === 'suburban_night') {
    skyline(P.far, 35, 95, 0.14, 50, 110, 'gable');
    for (let i = 0; i < 8; i++) {
      const x = 110 + i * 240;
      const y = U.rand(330, 395);
      g.save();
      g.shadowColor = P.accent;
      g.shadowBlur = 14;
      g.strokeStyle = P.accent;
      g.lineWidth = 2.5;
      g.strokeRect(x, y, U.rand(70, 110), 24);
      g.restore();
    }
    skyline(P.near, 24, 65, 0.2, 60, 130, 'gable');
  } else if (L === 'civic_storm') {
    skyline(P.far, 50, 150, 0.12);
    // Neoclassical civic facade with illuminated clock
    const cx = 1024;
    g.fillStyle = P.near;
    g.fillRect(cx - 210, 260, 420, 252);
    g.beginPath();
    g.moveTo(cx - 230, 260);
    g.lineTo(cx, 155);
    g.lineTo(cx + 230, 260);
    g.closePath();
    g.fill();
    g.fillStyle = '#182238';
    [-160, -96, 96, 160].forEach((ox) => g.fillRect(cx + ox - 10, 260, 20, 252));

    // Illuminated clock dial
    g.save();
    g.shadowColor = P.lit;
    g.shadowBlur = 24;
    g.fillStyle = P.lit;
    g.beginPath();
    g.arc(cx, 222, 26, 0, Math.PI * 2);
    g.fill();
    g.restore();
    g.strokeStyle = '#090d18';
    g.lineWidth = 3;
    g.beginPath();
    g.moveTo(cx, 222);
    g.lineTo(cx - 12, 210);
    g.moveTo(cx, 222);
    g.lineTo(cx + 10, 205);
    g.stroke();

    skyline(P.near, 30, 95, 0.16, 45, 100);
  } else if (L === 'commercial_plaza') {
    skyline(P.far, 45, 130, 0.12);
    // Low-rise commercial esplanade + illuminated geometric marquee (brand-free)
    g.fillStyle = P.near;
    g.fillRect(360, 310, 1320, 202);
    g.fillStyle = '#142034';
    g.fillRect(880, 270, 288, 242);
    g.save();
    g.shadowColor = P.accent;
    g.shadowBlur = 18;
    g.strokeStyle = P.accent;
    g.lineWidth = 4;
    g.strokeRect(520, 330, 260, 46);
    g.fillStyle = 'rgba(56, 189, 248, 0.25)';
    g.fillRect(524, 334, 252, 38);
    g.restore();
    [220, 580, 1024, 1460, 1820].forEach((lx) => {
      const glow = g.createRadialGradient(lx, 320, 4, lx, 320, 85);
      glow.addColorStop(0, 'rgba(255, 195, 105, 0.7)');
      glow.addColorStop(1, 'rgba(255, 195, 105, 0)');
      g.fillStyle = glow;
      g.beginPath();
      g.arc(lx, 320, 85, 0, Math.PI * 2);
      g.fill();
    });
    skyline(P.near, 28, 85, 0.18, 50, 120);
  } else if (L === 'elevated_neon') {
    skyline(P.far, 90, 270, 0.16, 45, 110);
    // Elevated skyway arches and aerial traffic trails
    g.save();
    g.shadowColor = '#22d3ee';
    g.shadowBlur = 16;
    g.strokeStyle = 'rgba(34, 211, 238, 0.8)';
    g.lineWidth = 3;
    g.beginPath();
    g.moveTo(0, 310);
    g.quadraticCurveTo(1024, 240, 2048, 310);
    g.stroke();
    g.shadowColor = '#f472b6';
    g.strokeStyle = 'rgba(244, 114, 182, 0.78)';
    g.beginPath();
    g.moveTo(0, 350);
    g.quadraticCurveTo(1024, 290, 2048, 350);
    g.stroke();
    g.restore();
    for (let i = 0; i < 16; i++) {
      const tx = U.rand(80, 1900);
      const ty = U.rand(255, 345);
      g.fillStyle = i % 2 === 0 ? '#22d3ee' : '#f472b6';
      g.fillRect(tx, ty, U.rand(30, 80), 3);
    }
    skyline(P.near, 45, 155, 0.22, 40, 100);
  } else {
    // horizon_stable: clean present-day skyline
    skyline(P.far, 75, 240, 0.14, 45, 105);
    for (let i = 0; i < 7; i++) {
      const x = 140 + i * 280 + U.rand(-35, 35);
      const w = U.rand(65, 110);
      const h = U.rand(240, 390);
      const gg = g.createLinearGradient(x, 0, x + w, 0);
      gg.addColorStop(0, '#0d1626');
      gg.addColorStop(1, '#1a2a44');
      g.fillStyle = gg;
      g.fillRect(x, 512 - h, w, h);
      g.fillStyle = 'rgba(190,225,255,0.5)';
      g.fillRect(x, 512 - h, 2, h);
      g.fillRect(x + w - 2, 512 - h, 2, h);
      for (let y = 512 - h + 14; y < 505; y += 11) {
        if (Math.random() < 0.5) {
          g.fillStyle = `rgba(200,230,255,${U.rand(0.12, 0.45)})`;
          g.fillRect(x + 5, y, w - 10, 2);
        }
      }
    }
    skyline(P.near, 40, 145, 0.2);
  }

  return canvasTex(c);
}

export const BACKDROPS: THREE.CanvasTexture[] = ERAS.map(makeBackdrop);
