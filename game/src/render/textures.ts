import * as THREE from 'three';
import { LORE_CONFIG, type EraConfig } from '../config/lore.config';
import { U } from '../core/math';
import { ERAS } from '../core/state';
import { renderer } from './renderer';

const maxAniso = Math.min(8, renderer.capabilities.getMaxAnisotropy());
const texLoader = new THREE.TextureLoader();

/** Loads a forged texture from public/assets via relative URL with sRGB & anisotropy setup. */
export function loadForgedTexture(
  relUrl: string,
  { srgb = true, repeat = null }: { srgb?: boolean; repeat?: [number, number] | null } = {}
): THREE.Texture {
  const t = texLoader.load(relUrl);
  if (srgb) t.colorSpace = THREE.SRGBColorSpace;
  if (repeat) {
    t.wrapS = t.wrapT = THREE.RepeatWrapping;
    t.repeat.set(repeat[0], repeat[1]);
  }
  t.anisotropy = maxAniso;
  return t;
}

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
  const [c, g] = makeCanvas(256, 80);
  g.fillStyle = '#070a10';
  g.fillRect(0, 0, 256, 80);
  g.fillStyle = '#18202c';
  for (let y = 6; y < 80; y += 9) {
    g.fillRect(0, y, 256, 3);
  }
  g.fillStyle = 'rgba(7, 10, 16, 0.72)';
  g.fillRect(46, 12, 164, 56);
  const grad = g.createLinearGradient(0, 18, 0, 62);
  grad.addColorStop(0, '#f8fafc');
  grad.addColorStop(0.5, '#cbd5e1');
  grad.addColorStop(1, '#94a3b8');
  g.fillStyle = grad;
  g.font = '900 40px "JetBrains Mono", monospace';
  g.textAlign = 'center';
  g.textBaseline = 'middle';
  g.fillText(badgeText, 128, 42);
  return canvasTex(c);
}

/** Creates a procedural multi-cell grid taillight texture (amber outer, red center, white reverse inner). */
export function createTaillightGridTexture(): THREE.CanvasTexture {
  const [c, g] = makeCanvas(256, 128);
  g.fillStyle = '#06080d';
  g.fillRect(0, 0, 256, 128);

  const cols = 5;
  const rows = 2;
  const padX = 8;
  const padY = 8;
  const gap = 7;
  const cellW = (256 - padX * 2 - gap * (cols - 1)) / cols;
  const cellH = (128 - padY * 2 - gap * (rows - 1)) / rows;

  for (let r = 0; r < rows; r++) {
    for (let col = 0; col < cols; col++) {
      let base = '#ff1f30';
      let hi = '#ff6b78';
      if (col === 0) {
        base = '#ff9c1a';
        hi = '#ffd27a';
      } else if (col === cols - 1 && r === 1) {
        base = '#e8f4ff';
        hi = '#ffffff';
      }
      const x = padX + col * (cellW + gap);
      const y = padY + r * (cellH + gap);
      const gr = g.createLinearGradient(x, y, x, y + cellH);
      gr.addColorStop(0, hi);
      gr.addColorStop(0.45, base);
      gr.addColorStop(1, base);
      g.fillStyle = gr;
      g.fillRect(x, y, cellW, cellH);

      g.fillStyle = 'rgba(0, 0, 0, 0.22)';
      for (let sy = y + 4; sy < y + cellH - 2; sy += 6) {
        g.fillRect(x, sy, cellW, 1.5);
      }
    }
  }
  return canvasTex(c);
}

/** Creates a procedural vintage locomotive nameplate medallion (brand-free). */
export function createTrainBadgeTexture(badgeText: string): THREE.CanvasTexture {
  const [c, g] = makeCanvas(256, 128);
  g.clearRect(0, 0, 256, 128);

  const drawOctagon = (pad: number): void => {
    const ch = 22;
    g.beginPath();
    g.moveTo(pad + ch, pad);
    g.lineTo(256 - pad - ch, pad);
    g.lineTo(256 - pad, pad + ch);
    g.lineTo(256 - pad, 128 - pad - ch);
    g.lineTo(256 - pad - ch, 128 - pad);
    g.lineTo(pad + ch, 128 - pad);
    g.lineTo(pad, 128 - pad - ch);
    g.lineTo(pad, pad + ch);
    g.closePath();
  };

  drawOctagon(4);
  g.fillStyle = '#5f1410';
  g.fill();
  g.strokeStyle = '#e5b85b';
  g.lineWidth = 6;
  g.stroke();

  drawOctagon(14);
  g.fillStyle = '#3c0b09';
  g.fill();
  g.strokeStyle = '#c59234';
  g.lineWidth = 3;
  g.stroke();

  g.fillStyle = '#fff1c9';
  g.font = '900 50px "JetBrains Mono", monospace';
  g.textAlign = 'center';
  g.textBaseline = 'middle';
  g.fillText(badgeText, 128, 66);
  return canvasTex(c);
}

/** Creates a procedural retro Sports Almanac cover texture (brand-free). */
export function createAlmanacTexture(): THREE.CanvasTexture {
  const [c, g] = makeCanvas(256, 384);

  // Silver-grey upper field
  g.fillStyle = '#9ca3af';
  g.fillRect(0, 0, 256, 178);

  // Top crimson header bar with stars + CRONAL
  g.fillStyle = '#dc2626';
  g.fillRect(0, 0, 256, 34);
  g.fillStyle = '#ffffff';
  g.font = '800 18px "JetBrains Mono", monospace';
  g.textAlign = 'center';
  g.textBaseline = 'middle';
  g.fillText('★ ★ CRONAL ★ ★', 128, 18);

  // Bold red SPORTS + bold shadowed white ALMANAC
  g.fillStyle = '#b91c1c';
  g.font = '900 44px Inter, sans-serif';
  g.fillText('SPORTS', 128, 66);

  g.fillStyle = '#111827';
  g.font = '900 42px Inter, sans-serif';
  g.fillText('ALMANAC', 131, 113);
  g.fillStyle = '#f8fafc';
  g.fillText('ALMANAC', 128, 110);

  // Subtitle + black 1950-2000 band
  g.fillStyle = '#991b1b';
  g.font = '700 11px "JetBrains Mono", monospace';
  g.fillText('COMPLETE SPORTS STATISTICS', 128, 138);

  g.fillStyle = '#09090b';
  g.fillRect(0, 148, 256, 34);
  g.fillStyle = '#facc15';
  g.font = '900 28px "JetBrains Mono", monospace';
  g.fillText('1950–2000', 128, 166);

  // Vibrant crimson lower panel with stylized sports figures
  g.fillStyle = '#ef4444';
  g.fillRect(0, 182, 256, 202);
  g.fillStyle = 'rgba(127, 29, 29, 0.35)';
  g.fillRect(0, 182, 256, 14);

  // Stylized player silhouettes (abstract retro art)
  g.fillStyle = '#1d4ed8';
  g.beginPath();
  g.arc(105, 224, 14, 0, Math.PI * 2);
  g.fill();
  g.fillRect(88, 238, 34, 42);

  g.fillStyle = '#15803d';
  g.beginPath();
  g.arc(178, 252, 15, 0, Math.PI * 2);
  g.fill();
  g.fillRect(158, 268, 40, 48);

  g.fillStyle = '#ffffff';
  g.font = '900 20px "JetBrains Mono", monospace';
  g.fillText('31', 178, 292);

  g.fillStyle = '#78350f';
  g.beginPath();
  g.ellipse(60, 336, 34, 16, -0.18, 0, Math.PI * 2);
  g.fill();
  g.fillStyle = '#facc15';
  g.beginPath();
  g.arc(62, 314, 9, 0, Math.PI * 2);
  g.fill();

  // Bottom-right bright yellow diagonal stats corner
  g.fillStyle = '#facc15';
  g.beginPath();
  g.moveTo(118, 384);
  g.lineTo(256, 286);
  g.lineTo(256, 384);
  g.closePath();
  g.fill();

  g.save();
  g.translate(206, 354);
  g.rotate(-0.62);
  g.fillStyle = '#111827';
  g.font = '800 11px "JetBrains Mono", monospace';
  g.fillText('ALL-ERA STATS', 0, 0);
  g.restore();

  return canvasTex(c);
}

/** Creates a procedural vintage newspaper front-page texture (brand-free). */
export function createNewspaperTexture(): THREE.CanvasTexture {
  const [c, g] = makeCanvas(256, 256);
  g.fillStyle = '#f2e6cc';
  g.fillRect(0, 0, 256, 256);
  g.strokeStyle = '#c4b18e';
  g.lineWidth = 4;
  g.strokeRect(4, 4, 248, 248);

  // Masthead bar
  g.fillStyle = '#1f1b16';
  g.fillRect(14, 14, 228, 34);
  g.fillStyle = '#f5ebd4';
  g.font = '800 18px "JetBrains Mono", monospace';
  g.textAlign = 'center';
  g.textBaseline = 'middle';
  g.fillText('CRÓNICA CRONAL', 128, 32);

  // Sub-rule + edition line
  g.fillStyle = '#473e33';
  g.fillRect(14, 54, 228, 3);
  g.fillRect(14, 62, 130, 6);
  g.fillRect(160, 62, 82, 6);

  // Bold headline stripes
  g.fillStyle = '#181410';
  g.fillRect(14, 78, 228, 16);
  g.fillRect(14, 100, 194, 14);

  // Flux clock photo box
  g.fillStyle = '#252834';
  g.fillRect(14, 126, 102, 92);
  g.strokeStyle = '#7dd3fc';
  g.lineWidth = 3;
  g.beginPath();
  g.arc(65, 172, 28, 0, Math.PI * 2);
  g.stroke();
  g.beginPath();
  g.moveTo(65, 172);
  g.lineTo(65, 152);
  g.moveTo(65, 172);
  g.lineTo(80, 179);
  g.stroke();

  // Column copy lines
  g.fillStyle = '#3b332a';
  for (let y = 128; y <= 214; y += 11) {
    const w = y % 22 === 0 ? 104 : 114;
    g.fillRect(128, y, w, 5);
  }
  for (let y = 228; y <= 240; y += 10) {
    g.fillRect(14, y, 228, 5);
  }
  return canvasTex(c);
}

export interface SignLineSpec {
  text: string;
  color: string;
  font: string;
  y: number;
  stroke?: string;
}

export interface SignTextureOptions {
  width?: number;
  height?: number;
  bg: string;
  border?: { color: string; width: number };
  stripeBg?: { colorA: string; colorB: string; count: number };
  lines: SignLineSpec[];
}

/** Creates a crisp procedural storefront/road sign texture without external assets. */
export function createSignTexture(opts: SignTextureOptions): THREE.CanvasTexture {
  const w = opts.width ?? 512;
  const h = opts.height ?? 192;
  const [c, g] = makeCanvas(w, h);

  if (opts.stripeBg) {
    const sw = w / opts.stripeBg.count;
    for (let i = 0; i < opts.stripeBg.count; i++) {
      g.fillStyle = i % 2 === 0 ? opts.stripeBg.colorA : opts.stripeBg.colorB;
      g.fillRect(i * sw, 0, sw + 1, h);
    }
  } else {
    g.fillStyle = opts.bg;
    g.fillRect(0, 0, w, h);
  }

  if (opts.border) {
    g.strokeStyle = opts.border.color;
    g.lineWidth = opts.border.width;
    const half = opts.border.width * 0.5;
    g.strokeRect(half, half, w - opts.border.width, h - opts.border.width);
  }

  g.textAlign = 'center';
  g.textBaseline = 'middle';
  for (const line of opts.lines) {
    g.font = line.font;
    if (line.stroke) {
      g.strokeStyle = line.stroke;
      g.lineWidth = Math.max(3, Math.round(h * 0.04));
      g.strokeText(line.text, w * 0.5, line.y);
    }
    g.fillStyle = line.color;
    g.fillText(line.text, w * 0.5, line.y);
  }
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
  starburst: (() => {
    const [c, g] = makeCanvas(256, 256);
    const cx = 128;
    const cy = 128;
    const hash = (i: number): number => {
      const s = Math.sin(i * 12.9898 + 78.233) * 43758.5453;
      return s - Math.floor(s);
    };

    // Soft electric-blue outer plasma halo (kept subtle so clear gaps remain between spikes)
    const halo = g.createRadialGradient(cx, cy, 4, cx, cy, 118);
    halo.addColorStop(0, 'rgba(255, 255, 255, 0.88)');
    halo.addColorStop(0.26, 'rgba(110, 180, 255, 0.38)');
    halo.addColorStop(0.58, 'rgba(55, 115, 240, 0.1)');
    halo.addColorStop(0.85, 'rgba(30, 80, 220, 0)');
    halo.addColorStop(1, 'rgba(30, 80, 220, 0)');
    g.fillStyle = halo;
    g.fillRect(0, 0, 256, 256);

    g.globalCompositeOperation = 'lighter';

    // ~28 bold, sharp, high-contrast radial plasma shards
    for (let i = 0; i < 28; i++) {
      const ang = (i / 28) * Math.PI * 2 + (hash(i + 1) - 0.5) * 0.12;
      const len = 78 + hash(i * 3 + 7) * 48;
      const halfSpread = 0.032 + hash(i * 5 + 11) * 0.045;
      const sg = g.createRadialGradient(cx, cy, 3, cx, cy, len);
      sg.addColorStop(0, 'rgba(255, 255, 255, 0.96)');
      sg.addColorStop(0.36, 'rgba(190, 232, 255, 0.78)');
      sg.addColorStop(0.72, 'rgba(78, 168, 255, 0.44)');
      sg.addColorStop(1, 'rgba(40, 100, 255, 0)');
      g.fillStyle = sg;
      g.beginPath();
      g.moveTo(cx, cy);
      g.lineTo(cx + Math.cos(ang - halfSpread) * (len * 0.3), cy + Math.sin(ang - halfSpread) * (len * 0.3));
      g.lineTo(cx + Math.cos(ang) * len, cy + Math.sin(ang) * len);
      g.lineTo(cx + Math.cos(ang + halfSpread) * (len * 0.3), cy + Math.sin(ang + halfSpread) * (len * 0.3));
      g.closePath();
      g.fill();
    }

    // ~16 crisp pure-white narrow inner spikes
    for (let i = 0; i < 16; i++) {
      const ang = (i / 16) * Math.PI * 2 + (hash(i * 7 + 19) - 0.5) * 0.18;
      const len = 62 + hash(i * 11 + 23) * 56;
      const halfSpread = 0.018 + hash(i * 13 + 29) * 0.024;
      const sg = g.createRadialGradient(cx, cy, 2, cx, cy, len);
      sg.addColorStop(0, 'rgba(255, 255, 255, 1)');
      sg.addColorStop(0.52, 'rgba(235, 248, 255, 0.9)');
      sg.addColorStop(1, 'rgba(120, 195, 255, 0)');
      g.fillStyle = sg;
      g.beginPath();
      g.moveTo(cx, cy);
      g.lineTo(cx + Math.cos(ang - halfSpread) * (len * 0.28), cy + Math.sin(ang - halfSpread) * (len * 0.28));
      g.lineTo(cx + Math.cos(ang) * len, cy + Math.sin(ang) * len);
      g.lineTo(cx + Math.cos(ang + halfSpread) * (len * 0.28), cy + Math.sin(ang + halfSpread) * (len * 0.28));
      g.closePath();
      g.fill();
    }

    // Tight blinding pure-white radial core so spiky crown dominates well past core
    const core = g.createRadialGradient(cx, cy, 0, cx, cy, 34);
    core.addColorStop(0, 'rgba(255, 255, 255, 1)');
    core.addColorStop(0.45, 'rgba(240, 249, 255, 0.85)');
    core.addColorStop(1, 'rgba(180, 225, 255, 0)');
    g.fillStyle = core;
    g.beginPath();
    g.arc(cx, cy, 34, 0, Math.PI * 2);
    g.fill();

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
    g.fillStyle = '#cfd6df';
    g.fillRect(0, 0, 512, 512);
    for (let y = 0; y < 512; y++) {
      const v = 188 + Math.floor(Math.random() * 56);
      g.fillStyle = `rgba(${v},${v + 3},${v + 7},0.38)`;
      g.fillRect(0, y, 512, 1);
    }
    for (let i = 0; i < 650; i++) {
      const x = Math.random() * 512;
      const y = Math.floor(Math.random() * 512);
      const len = 30 + Math.random() * 140;
      const v = Math.random() < 0.5 ? 245 : 155;
      g.fillStyle = `rgba(${v},${v + 2},${v + 5},0.16)`;
      g.fillRect(x, y, len, 1);
    }
    return canvasTex(c, { repeat: [1, 1] });
  })(),
  brushedBump: (() => {
    const [c, g] = makeCanvas(512, 512);
    g.fillStyle = '#808080';
    g.fillRect(0, 0, 512, 512);
    for (let y = 0; y < 512; y++) {
      const v = 100 + Math.floor(Math.random() * 56);
      g.fillStyle = `rgb(${v},${v},${v})`;
      g.fillRect(0, y, 512, 1);
    }
    for (let i = 0; i < 800; i++) {
      const x = Math.random() * 512;
      const y = Math.floor(Math.random() * 512);
      const len = 24 + Math.random() * 120;
      const v = Math.random() < 0.5 ? 190 : 70;
      g.fillStyle = `rgba(${v},${v},${v},0.35)`;
      g.fillRect(x, y, len, 1);
    }
    return canvasTex(c, { srgb: false, repeat: [2, 2] });
  })(),
  tireTread: (() => {
    const [c, g] = makeCanvas(256, 256);
    g.fillStyle = '#141820';
    g.fillRect(0, 0, 256, 256);
    g.fillStyle = '#07090e';
    [54, 102, 154, 202].forEach((y) => g.fillRect(0, y - 5, 256, 10));
    g.strokeStyle = '#07090e';
    g.lineWidth = 7;
    for (let x = -32; x < 288; x += 32) {
      g.beginPath();
      g.moveTo(x, 0);
      g.lineTo(x + 20, 128);
      g.lineTo(x, 256);
      g.stroke();
    }
    return canvasTex(c, { repeat: [8, 1] });
  })(),
  tireTreadBump: (() => {
    const [c, g] = makeCanvas(256, 256);
    g.fillStyle = '#c8c8c8';
    g.fillRect(0, 0, 256, 256);
    g.fillStyle = '#202020';
    [54, 102, 154, 202].forEach((y) => g.fillRect(0, y - 5, 256, 10));
    g.strokeStyle = '#202020';
    g.lineWidth = 7;
    for (let x = -32; x < 288; x += 32) {
      g.beginPath();
      g.moveTo(x, 0);
      g.lineTo(x + 20, 128);
      g.lineTo(x, 256);
      g.stroke();
    }
    return canvasTex(c, { srgb: false, repeat: [8, 1] });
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
  taillightGrid: createTaillightGridTexture(),
  trainBadge: createTrainBadgeTexture(LORE_CONFIG.trainBadge),
  newspaper: createNewspaperTexture(),
  almanac: createAlmanacTexture(),
  dirtRoad: (() => {
    const [c, g] = makeCanvas(512, 512);
    const bg = g.createLinearGradient(0, 0, 512, 0);
    bg.addColorStop(0, '#a65838');
    bg.addColorStop(0.14, '#9e5235');
    bg.addColorStop(0.5, '#964b2f');
    bg.addColorStop(0.86, '#9e5235');
    bg.addColorStop(1, '#a65838');
    g.fillStyle = bg;
    g.fillRect(0, 0, 512, 512);

    // Textured gravel & terracotta speckles
    for (let i = 0; i < 11000; i++) {
      const r = 115 + Math.floor(Math.random() * 68);
      const gr = 56 + Math.floor(Math.random() * 44);
      const b = 34 + Math.floor(Math.random() * 32);
      g.fillStyle = `rgba(${r},${gr},${b},0.42)`;
      g.fillRect(Math.random() * 512, Math.random() * 512, 1 + Math.random() * 2.5, 1 + Math.random() * 2.5);
    }

    // Dual wagon-wheel ruts running vertically along Main Street
    [138, 178, 334, 374].forEach((rx) => {
      const rut = g.createLinearGradient(rx - 14, 0, rx + 14, 0);
      rut.addColorStop(0, 'rgba(92,44,24,0)');
      rut.addColorStop(0.5, 'rgba(84,38,20,0.45)');
      rut.addColorStop(1, 'rgba(92,44,24,0)');
      g.fillStyle = rut;
      g.fillRect(rx - 14, 0, 28, 512);
    });
    return canvasTex(c, { repeat: [1, 18] });
  })(),
  desertGround: (() => {
    const [c, g] = makeCanvas(512, 512);
    g.fillStyle = '#a65838';
    g.fillRect(0, 0, 512, 512);
    for (let i = 0; i < 42; i++) {
      const x = Math.random() * 512;
      const y = Math.random() * 512;
      const rad = U.rand(24, 78);
      const gr = g.createRadialGradient(x, y, 2, x, y, rad);
      gr.addColorStop(0, Math.random() < 0.5 ? 'rgba(196,118,74,0.34)' : 'rgba(132,64,38,0.32)');
      gr.addColorStop(1, 'rgba(166,88,56,0)');
      g.fillStyle = gr;
      g.beginPath();
      g.arc(x, y, rad, 0, Math.PI * 2);
      g.fill();
    }
    for (let i = 0; i < 12000; i++) {
      const v = Math.random();
      g.fillStyle = v < 0.5 ? 'rgba(110,50,28,0.32)' : 'rgba(218,144,96,0.28)';
      g.fillRect(Math.random() * 512, Math.random() * 512, 1 + Math.random() * 2.2, 1 + Math.random() * 2.2);
    }
    return canvasTex(c, { repeat: [28, 28] });
  })(),
  woodPlanks: (() => {
    const [c, g] = makeCanvas(512, 512);
    g.fillStyle = '#6e4b32';
    g.fillRect(0, 0, 512, 512);
    const rows = 12;
    const rh = 512 / rows;
    for (let r = 0; r < rows; r++) {
      const shade = U.rand(-16, 16);
      g.fillStyle = `rgb(${110 + shade},${75 + Math.floor(shade * 0.7)},${50 + Math.floor(shade * 0.5)})`;
      g.fillRect(0, r * rh + 1, 512, rh - 2);
      g.fillStyle = 'rgba(34,20,12,0.55)';
      g.fillRect(0, (r + 1) * rh - 2, 512, 3);
      for (let k = 0; k < 28; k++) {
        g.fillStyle = `rgba(42,24,14,${U.rand(0.08, 0.24)})`;
        g.fillRect(0, r * rh + U.rand(3, rh - 5), 512, 1.5);
      }
    }
    return canvasTex(c, { repeat: [2, 2] });
  })(),
  brickWall: (() => {
    const [c, g] = makeCanvas(256, 256);
    g.fillStyle = '#a38977'; // dusty mortar
    g.fillRect(0, 0, 256, 256);
    const rows = 12;
    const cols = 6;
    const bh = 256 / rows;
    const bw = 256 / cols;
    for (let r = 0; r < rows; r++) {
      const off = (r % 2) * (bw * 0.5);
      for (let col = -1; col <= cols; col++) {
        const s = Math.floor(U.rand(-18, 18));
        g.fillStyle = `rgb(${132 + s},${74 + Math.floor(s * 0.6)},${56 + Math.floor(s * 0.4)})`;
        g.fillRect(col * bw + off + 2, r * bh + 2, bw - 4, bh - 4);
      }
    }
    return canvasTex(c, { repeat: [3, 2] });
  })(),
  westernClock: (() => {
    const [c, g] = makeCanvas(512, 512);
    const cx = 256;
    const cy = 256;
    g.fillStyle = '#3b2416';
    g.fillRect(0, 0, 512, 512);

    // Outer carved wooden & brass-trimmed bezel rings
    const outerGrad = g.createRadialGradient(cx, cy, 175, cx, cy, 254);
    outerGrad.addColorStop(0, '#3a2214');
    outerGrad.addColorStop(0.55, '#6b4228');
    outerGrad.addColorStop(0.85, '#9d6a3e');
    outerGrad.addColorStop(1, '#2a180d');
    g.fillStyle = outerGrad;
    g.beginPath();
    g.arc(cx, cy, 252, 0, Math.PI * 2);
    g.fill();

    // Aged parchment dial face
    const faceGrad = g.createRadialGradient(cx, cy, 20, cx, cy, 206);
    faceGrad.addColorStop(0, '#efe0c6');
    faceGrad.addColorStop(0.75, '#e2c7a2');
    faceGrad.addColorStop(1, '#c69e74');
    g.fillStyle = faceGrad;
    g.beginPath();
    g.arc(cx, cy, 206, 0, Math.PI * 2);
    g.fill();

    // Concentric dark-brown track rings
    g.strokeStyle = '#332015';
    g.lineWidth = 6;
    g.beginPath();
    g.arc(cx, cy, 198, 0, Math.PI * 2);
    g.stroke();
    g.lineWidth = 5;
    g.beginPath();
    g.arc(cx, cy, 134, 0, Math.PI * 2);
    g.stroke();

    // Roman numerals I..XII
    const numerals = ['XII', 'I', 'II', 'III', 'IV', 'V', 'VI', 'VII', 'VIII', 'IX', 'X', 'XI'];
    g.fillStyle = '#29190f';
    g.font = '900 38px Georgia, serif';
    g.textAlign = 'center';
    g.textBaseline = 'middle';
    for (let i = 0; i < 12; i++) {
      const ang = (i * Math.PI) / 6;
      g.save();
      g.translate(cx + Math.sin(ang) * 166, cy - Math.cos(ang) * 166);
      g.rotate(ang);
      g.fillText(numerals[i], 0, 2);
      g.restore();
    }

    // Classic 1885 spade clock hands (pointing near 8:00 / 10:04 look)
    const drawHand = (angle: number, len: number, tail: number, w: number): void => {
      g.save();
      g.translate(cx, cy);
      g.rotate(angle);
      g.fillStyle = '#24170f';
      g.beginPath();
      g.moveTo(0, -len);
      g.lineTo(w, -len * 0.25);
      g.lineTo(w * 0.6, tail);
      g.lineTo(-w * 0.6, tail);
      g.lineTo(-w, -len * 0.25);
      g.closePath();
      g.fill();
      g.restore();
    };
    drawHand(-Math.PI * 0.66, 98, 28, 12); // Hour hand near VIII
    drawHand(Math.PI * 0.34, 138, 34, 9);  // Minute hand near II

    g.fillStyle = '#3b2416';
    g.beginPath();
    g.arc(cx, cy, 14, 0, Math.PI * 2);
    g.fill();
    return canvasTex(c);
  })(),
  grassLawn: (() => {
    const [c, g] = makeCanvas(512, 512);
    g.fillStyle = '#4c7739';
    g.fillRect(0, 0, 512, 512);
    // Subtle mowing stripes
    for (let x = 0; x < 512; x += 64) {
      g.fillStyle = (x / 64) % 2 === 0 ? 'rgba(104, 152, 74, 0.24)' : 'rgba(54, 92, 42, 0.22)';
      g.fillRect(x, 0, 64, 512);
    }
    // Organic turf speckle
    for (let i = 0; i < 12000; i++) {
      const shade = Math.random();
      g.fillStyle =
        shade < 0.35
          ? 'rgba(42, 76, 32, 0.34)'
          : shade < 0.72
            ? 'rgba(116, 162, 82, 0.28)'
            : 'rgba(148, 178, 92, 0.18)';
      g.fillRect(Math.random() * 512, Math.random() * 512, 1 + Math.random() * 2, 2 + Math.random() * 3);
    }
    return canvasTex(c, { repeat: [10, 10] });
  })(),
  sidewalkConcrete: (() => {
    const [c, g] = makeCanvas(512, 512);
    g.fillStyle = '#9aa0a6';
    g.fillRect(0, 0, 512, 512);
    for (let i = 0; i < 9000; i++) {
      const v = 135 + Math.floor(Math.random() * 44);
      g.fillStyle = `rgba(${v},${v + 1},${v + 3},0.35)`;
      g.fillRect(Math.random() * 512, Math.random() * 512, 1 + Math.random() * 2.2, 1 + Math.random() * 2.2);
    }
    // Expansion joints
    g.strokeStyle = 'rgba(66, 70, 76, 0.6)';
    g.lineWidth = 3;
    for (let y = 0; y <= 512; y += 128) {
      g.beginPath();
      g.moveTo(0, y);
      g.lineTo(512, y);
      g.stroke();
    }
    for (let x = 0; x <= 512; x += 128) {
      g.beginPath();
      g.moveTo(x, 0);
      g.lineTo(x, 512);
      g.stroke();
    }
    return canvasTex(c, { repeat: [2, 24] });
  })(),
  gravelPath: (() => {
    const [c, g] = makeCanvas(256, 256);
    g.fillStyle = '#9b8d7a';
    g.fillRect(0, 0, 256, 256);
    for (let i = 0; i < 6500; i++) {
      const v = Math.random();
      g.fillStyle =
        v < 0.35
          ? 'rgba(118, 104, 88, 0.45)'
          : v < 0.72
            ? 'rgba(178, 162, 140, 0.42)'
            : 'rgba(84, 74, 64, 0.32)';
      g.fillRect(Math.random() * 256, Math.random() * 256, 1.5 + Math.random() * 2, 1.5 + Math.random() * 2);
    }
    return canvasTex(c, { repeat: [2, 12] });
  })(),
  clock1985: (() => {
    const [c, g] = makeCanvas(512, 512);
    const cx = 256;
    const cy = 256;
    g.fillStyle = '#323438';
    g.fillRect(0, 0, 512, 512);

    // Aged stone/bronze bezel
    const outerGrad = g.createRadialGradient(cx, cy, 185, cx, cy, 254);
    outerGrad.addColorStop(0, '#3e3d3a');
    outerGrad.addColorStop(0.65, '#68645c');
    outerGrad.addColorStop(1, '#262523');
    g.fillStyle = outerGrad;
    g.beginPath();
    g.arc(cx, cy, 252, 0, Math.PI * 2);
    g.fill();

    // Aged ivory dial face (off-white to avoid daylight bloom blow-out)
    const faceGrad = g.createRadialGradient(cx, cy, 20, cx, cy, 206);
    faceGrad.addColorStop(0, '#e5decb');
    faceGrad.addColorStop(0.78, '#d4cab0');
    faceGrad.addColorStop(1, '#b5a88d');
    g.fillStyle = faceGrad;
    g.beginPath();
    g.arc(cx, cy, 206, 0, Math.PI * 2);
    g.fill();

    // Subtle lightning scorch weathering at top edge
    const scorch = g.createRadialGradient(cx, 62, 6, cx, 62, 105);
    scorch.addColorStop(0, 'rgba(38, 34, 30, 0.42)');
    scorch.addColorStop(1, 'rgba(38, 34, 30, 0)');
    g.fillStyle = scorch;
    g.beginPath();
    g.arc(cx, cy, 206, 0, Math.PI * 2);
    g.fill();

    // Minute track & inner circle
    g.strokeStyle = '#22211e';
    g.lineWidth = 6;
    g.beginPath();
    g.arc(cx, cy, 198, 0, Math.PI * 2);
    g.stroke();
    g.lineWidth = 4;
    g.beginPath();
    g.arc(cx, cy, 134, 0, Math.PI * 2);
    g.stroke();

    // Roman numerals I..XII
    const numerals = ['XII', 'I', 'II', 'III', 'IV', 'V', 'VI', 'VII', 'VIII', 'IX', 'X', 'XI'];
    g.fillStyle = '#1f1e1b';
    g.font = '900 38px Georgia, serif';
    g.textAlign = 'center';
    g.textBaseline = 'middle';
    for (let i = 0; i < 12; i++) {
      const ang = (i * Math.PI) / 6;
      g.save();
      g.translate(cx + Math.sin(ang) * 166, cy - Math.cos(ang) * 166);
      g.rotate(ang);
      g.fillText(numerals[i], 0, 2);
      g.restore();
    }

    // Radial crack lines across the glass/dial
    g.strokeStyle = 'rgba(40, 38, 34, 0.45)';
    g.lineWidth = 2;
    [
      [256, 56, 232, 130, 248, 198],
      [256, 56, 286, 118, 272, 176],
      [248, 198, 190, 236, 135, 250],
    ].forEach((pts) => {
      g.beginPath();
      g.moveTo(pts[0], pts[1]);
      g.lineTo(pts[2], pts[3]);
      g.lineTo(pts[4], pts[5]);
      g.stroke();
    });

    // Black spade hands frozen at 10:04
    const drawHand = (angle: number, len: number, tail: number, w: number): void => {
      g.save();
      g.translate(cx, cy);
      g.rotate(angle);
      g.fillStyle = '#141414';
      g.beginPath();
      g.moveTo(0, -len);
      g.lineTo(w, -len * 0.25);
      g.lineTo(w * 0.6, tail);
      g.lineTo(-w * 0.6, tail);
      g.lineTo(-w, -len * 0.25);
      g.closePath();
      g.fill();
      g.restore();
    };
    drawHand(-Math.PI * 0.32, 102, 26, 12); // Hour hand at ~10:04
    drawHand(Math.PI * 0.133, 146, 32, 9); // Minute hand at 4 minutes past

    g.fillStyle = '#1b1b1b';
    g.beginPath();
    g.arc(cx, cy, 14, 0, Math.PI * 2);
    g.fill();
    return canvasTex(c);
  })(),
  welcomeSign1985: (() => {
    const [c, g] = makeCanvas(1024, 640);
    // Transparent canvas around sign silhouette, painted white timber sign body
    g.clearRect(0, 0, 1024, 640);

    // Main white painted wooden board
    g.fillStyle = '#dcdad2';
    g.fillRect(108, 72, 808, 410);
    g.strokeStyle = '#6c7075';
    g.lineWidth = 6;
    g.strokeRect(111, 75, 802, 404);

    // Top cut-out "WELCOME" lettering strip
    g.fillStyle = '#474b52';
    g.font = '900 72px Georgia, serif';
    g.textAlign = 'center';
    g.textBaseline = 'middle';
    g.fillText('WELCOME', 512, 44);

    // Main sign typography
    g.fillStyle = '#3f444a';
    g.font = '700 40px Georgia, serif';
    g.fillText('— TO —', 512, 132);
    g.font = '900 84px Impact, "Arial Black", sans-serif';
    g.fillText('HILL VALLEY', 512, 214);
    g.font = 'italic 700 42px Georgia, serif';
    g.fillText('"A Nice Place To Live"', 512, 290);

    // Dark charcoal "PLEASE DRIVE CAREFULLY!" bar
    g.fillStyle = '#484c52';
    g.fillRect(216, 336, 592, 58);
    g.fillStyle = '#dcdad2';
    g.font = '800 32px "Arial Black", sans-serif';
    g.fillText('PLEASE DRIVE CAREFULLY!', 512, 366);

    // Helper for circular civic medallions
    const drawSeal = (
      x: number,
      y: number,
      r: number,
      ringCol: string,
      coreCol: string,
      label: string,
      txtCol: string
    ): void => {
      g.fillStyle = '#dcdad2';
      g.beginPath();
      g.arc(x, y, r + 5, 0, Math.PI * 2);
      g.fill();
      g.fillStyle = ringCol;
      g.beginPath();
      g.arc(x, y, r, 0, Math.PI * 2);
      g.fill();
      g.fillStyle = coreCol;
      g.beginPath();
      g.arc(x, y, r * 0.68, 0, Math.PI * 2);
      g.fill();
      g.fillStyle = txtCol;
      g.font = `900 ${Math.round(r * 0.45)}px sans-serif`;
      g.fillText(label, x, y + 2);
    };

    // Left civic medallions (Kiwanis, Jaycees, Rotary, American Legion)
    drawSeal(106, 135, 58, '#1e3a8a', '#eab308', 'K', '#1e3a8a');
    g.fillStyle = '#c8aa7e';
    g.fillRect(46, 224, 120, 96);
    g.fillStyle = '#991b1b';
    g.font = 'italic 900 26px Georgia, serif';
    g.fillText('Jaycees', 106, 256);
    g.fillStyle = '#27272a';
    g.font = '700 18px sans-serif';
    g.fillText('WELCOME', 106, 292);
    drawSeal(140, 442, 62, '#1d4ed8', '#facc15', 'ROTARY', '#1e3a8a');
    drawSeal(250, 558, 56, '#b45309', '#1e3a8a', '★', '#facc15');

    // Bottom Future Farmers + Lions + Chamber + YMCA
    g.fillStyle = '#dcdad2';
    g.fillRect(326, 466, 154, 162);
    g.strokeStyle = '#1e3a8a';
    g.lineWidth = 4;
    g.strokeRect(328, 468, 150, 158);
    g.fillStyle = '#1e3a8a';
    g.font = '800 19px sans-serif';
    g.fillText('Future Farmers', 403, 494);
    g.fillText('of America', 403, 514);
    g.fillStyle = '#d97706';
    g.beginPath();
    g.arc(403, 558, 32, 0, Math.PI * 2);
    g.fill();
    g.fillStyle = '#1e3a8a';
    g.font = '900 18px sans-serif';
    g.fillText('HILL VALLEY', 403, 608);

    drawSeal(562, 526, 58, '#1d4ed8', '#eab308', 'L', '#1d4ed8');
    g.fillStyle = '#484c52';
    g.fillRect(528, 588, 118, 48);
    g.fillStyle = '#dcdad2';
    g.font = '700 13px sans-serif';
    g.fillText('HILL VALLEY', 587, 604);
    g.fillText('CHAMBER', 587, 621);

    // Right civic medallions (Camp Fire Girls, Optimist, Grange, YMCA)
    drawSeal(892, 154, 62, '#dcdad2', '#1e40af', '🔥', '#f97316');
    drawSeal(896, 322, 64, '#854d0e', '#facc15', 'OPT', '#1e3a8a');
    drawSeal(760, 514, 54, '#a16207', '#dcdad2', 'GRANGE', '#78350f');
    drawSeal(782, 596, 42, '#dc2626', '#dcdad2', 'YMCA', '#1e3a8a');

    return canvasTex(c);
  })(),
  highwaySign1985: (() => {
    const [c, g] = makeCanvas(512, 640);
    g.clearRect(0, 0, 512, 640);

    const drawCard = (x: number, y: number, w: number, h: number, bg = '#dcdad2', border = '#27272a'): void => {
      g.fillStyle = bg;
      g.fillRect(x, y, w, h);
      g.strokeStyle = border;
      g.lineWidth = 5;
      g.strokeRect(x + 3, y + 3, w - 6, h - 6);
    };

    const drawShield = (x: number, y: number, w: number, h: number, num: string): void => {
      g.fillStyle = '#dcdad2';
      g.beginPath();
      g.moveTo(x + 12, y);
      g.lineTo(x + w - 12, y);
      g.lineTo(x + w, y + h * 0.38);
      g.quadraticCurveTo(x + w * 0.5, y + h * 1.05, x + w * 0.5, y + h);
      g.quadraticCurveTo(x + w * 0.5, y + h * 1.05, x, y + h * 0.38);
      g.closePath();
      g.fill();
      g.strokeStyle = '#18181b';
      g.lineWidth = 5;
      g.stroke();
      g.fillStyle = '#18181b';
      g.font = '900 18px sans-serif';
      g.textAlign = 'center';
      g.textBaseline = 'middle';
      g.fillText('US', x + w * 0.5, y + h * 0.24);
      g.font = '900 44px "Arial Black", sans-serif';
      g.fillText(num, x + w * 0.5, y + h * 0.62);
    };

    // Left stack: SOUTH / US 8 / right arrow / NO STOPPING / yellow BUS
    drawCard(26, 20, 176, 56);
    g.fillStyle = '#18181b';
    g.font = '900 32px sans-serif';
    g.textAlign = 'center';
    g.textBaseline = 'middle';
    g.fillText('SOUTH', 114, 49);

    drawShield(50, 90, 128, 114, '8');

    drawCard(26, 222, 176, 62);
    g.fillStyle = '#18181b';
    g.fillRect(58, 247, 74, 12);
    g.beginPath();
    g.moveTo(132, 232);
    g.lineTo(172, 253);
    g.lineTo(132, 274);
    g.closePath();
    g.fill();

    drawCard(26, 298, 176, 122, '#dcdad2', '#b91c1c');
    g.fillStyle = '#b91c1c';
    g.font = '900 34px sans-serif';
    g.fillText('NO', 114, 326);
    g.font = '900 22px sans-serif';
    g.fillText('STOPPING', 114, 360);
    g.font = '800 18px sans-serif';
    g.fillText('ANY TIME', 114, 392);

    // Yellow BUS triangle
    g.fillStyle = '#d9b526';
    g.beginPath();
    g.moveTo(114, 438);
    g.lineTo(198, 562);
    g.lineTo(30, 562);
    g.closePath();
    g.fill();
    g.strokeStyle = '#18181b';
    g.lineWidth = 4;
    g.stroke();
    g.fillStyle = '#18181b';
    g.font = '900 28px sans-serif';
    g.fillText('BUS', 114, 530);

    // Right stack: EAST / US 395
    drawCard(292, 20, 176, 56);
    g.fillStyle = '#18181b';
    g.font = '900 32px sans-serif';
    g.fillText('EAST', 380, 49);

    drawShield(312, 90, 136, 118, '395');

    return canvasTex(c);
  })(),
  flagUS: (() => {
    const [c, g] = makeCanvas(256, 160);
    for (let i = 0; i < 13; i++) {
      g.fillStyle = i % 2 === 0 ? '#a82328' : '#dcdad0';
      g.fillRect(0, (i * 160) / 13, 256, 160 / 13 + 1);
    }
    g.fillStyle = '#1c3566';
    g.fillRect(0, 0, 108, (160 * 7) / 13);
    g.fillStyle = '#dcdad0';
    for (let r = 0; r < 4; r++) {
      for (let col = 0; col < 5; col++) {
        g.fillRect(10 + col * 20 + (r % 2) * 8, 10 + r * 20, 4, 4);
      }
    }
    return canvasTex(c);
  })(),
  noLanding2015: (() => {
    const [c, g] = makeCanvas(512, 512);
    g.clearRect(0, 0, 512, 512);
    // Crisp weathered painted "NO LANDING" road lettering (subdued luminance to avoid bloom washout)
    g.fillStyle = 'rgba(206, 214, 224, 0.78)';
    g.font = '900 72px "Arial Black", Impact, sans-serif';
    g.textAlign = 'center';
    g.textBaseline = 'middle';
    g.fillText(LORE_CONFIG.world2015.noLanding, 256, 112);

    // Red circle-slash hover restriction emblem
    g.fillStyle = 'rgba(196, 204, 216, 0.72)';
    g.beginPath();
    g.arc(256, 336, 128, 0, Math.PI * 2);
    g.fill();

    g.strokeStyle = 'rgba(198, 42, 46, 0.88)';
    g.lineWidth = 28;
    g.beginPath();
    g.arc(256, 336, 116, 0, Math.PI * 2);
    g.stroke();

    g.beginPath();
    g.moveTo(174, 254);
    g.lineTo(338, 418);
    g.stroke();
    return canvasTex(c);
  })(),
  welcomeSign2015: (() => {
    const [c, g] = makeCanvas(1024, 512);
    const W = LORE_CONFIG.world2015;
    const bg = g.createLinearGradient(0, 0, 1024, 512);
    bg.addColorStop(0, '#0f2035');
    bg.addColorStop(0.55, '#16324d');
    bg.addColorStop(1, '#0c192b');
    g.fillStyle = bg;
    g.fillRect(0, 0, 1024, 512);

    g.strokeStyle = '#22d3ee';
    g.lineWidth = 10;
    g.strokeRect(18, 18, 988, 476);
    g.strokeStyle = '#f472b6';
    g.lineWidth = 4;
    g.strokeRect(34, 34, 956, 444);

    g.textAlign = 'center';
    g.textBaseline = 'middle';
    g.fillStyle = '#a5f3fc';
    g.font = '800 38px "JetBrains Mono", monospace';
    g.fillText(W.welcomeTop, 512, 104);

    g.fillStyle = '#f8fafc';
    g.font = '900 76px "Arial Black", sans-serif';
    g.fillText(W.welcomeMain, 512, 206);

    g.fillStyle = '#f9a8d4';
    g.font = 'italic 700 38px Georgia, serif';
    g.fillText(W.welcomeSub, 512, 296);

    g.fillStyle = '#082f49';
    g.fillRect(96, 362, 832, 68);
    g.strokeStyle = '#38bdf8';
    g.lineWidth = 3;
    g.strokeRect(96, 362, 832, 68);
    g.fillStyle = '#67e8f9';
    g.font = '800 24px "JetBrains Mono", monospace';
    g.fillText(W.welcomeRule, 512, 396);
    return canvasTex(c);
  })(),
  holoScanlines: (() => {
    const [c, g] = makeCanvas(256, 256);
    g.fillStyle = 'rgba(14, 165, 233, 0.28)';
    g.fillRect(0, 0, 256, 256);
    for (let y = 0; y < 256; y += 6) {
      g.fillStyle = y % 12 === 0 ? 'rgba(103, 232, 249, 0.85)' : 'rgba(56, 189, 248, 0.35)';
      g.fillRect(0, y, 256, 2);
    }
    for (let x = 0; x < 256; x += 32) {
      g.fillStyle = 'rgba(165, 243, 252, 0.16)';
      g.fillRect(x, 0, 1, 256);
    }
    return canvasTex(c, { repeat: [2, 2] });
  })(),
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
    // Sunlit warm Monument Valley distant horizon ridges + soft golden haze
    const sun = g.createRadialGradient(1024, 376, 18, 1024, 376, 332);
    sun.addColorStop(0, 'rgba(255, 224, 170, 0.55)');
    sun.addColorStop(0.55, 'rgba(232, 152, 102, 0.28)');
    sun.addColorStop(1, 'rgba(210, 120, 76, 0)');
    g.fillStyle = sun;
    g.fillRect(0, 0, 2048, 512);

    g.fillStyle = P.far;
    g.beginPath();
    g.moveTo(0, 512);
    g.lineTo(0, 390);
    g.lineTo(140, 376);
    g.lineTo(250, 315);
    g.lineTo(310, 315);
    g.lineTo(370, 392);
    g.lineTo(660, 398);
    g.lineTo(790, 338);
    g.lineTo(940, 338);
    g.lineTo(1030, 405);
    g.lineTo(1320, 402);
    g.lineTo(1440, 326);
    g.lineTo(1550, 326);
    g.lineTo(1640, 396);
    g.lineTo(1880, 368);
    g.lineTo(2048, 388);
    g.lineTo(2048, 512);
    g.closePath();
    g.fill();

    g.fillStyle = P.near;
    g.beginPath();
    g.moveTo(0, 512);
    g.lineTo(0, 432);
    g.lineTo(420, 424);
    g.lineTo(780, 444);
    g.lineTo(1240, 438);
    g.lineTo(1690, 426);
    g.lineTo(2048, 438);
    g.lineTo(2048, 512);
    g.closePath();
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
    // Sunlit 1985 California valley horizon: cumulus puffs, misty wooded foothills, faint town rooflines
    g.fillStyle = 'rgba(236, 244, 250, 0.42)';
    for (let i = 0; i < 14; i++) {
      const cx = 80 + i * 150 + U.rand(-30, 30);
      const cy = U.rand(95, 195);
      const rw = U.rand(85, 165);
      const rh = U.rand(24, 42);
      g.beginPath();
      g.ellipse(cx, cy, rw, rh, 0, 0, Math.PI * 2);
      g.fill();
      g.beginPath();
      g.ellipse(cx - rw * 0.32, cy + 6, rw * 0.62, rh * 0.72, 0, 0, Math.PI * 2);
      g.fill();
      g.beginPath();
      g.ellipse(cx + rw * 0.34, cy + 8, rw * 0.58, rh * 0.68, 0, 0, Math.PI * 2);
      g.fill();
    }

    // Far misty blue-green California hills
    g.fillStyle = P.far;
    g.beginPath();
    g.moveTo(0, 512);
    g.lineTo(0, 345);
    for (let x = 0; x <= 2048; x += 64) {
      const y = 328 + Math.sin(x * 0.0042) * 34 + Math.cos(x * 0.011) * 16;
      g.lineTo(x, y);
    }
    g.lineTo(2048, 512);
    g.closePath();
    g.fill();

    // Nearer wooded green foothills with soft tree-crown silhouettes
    g.fillStyle = P.near;
    g.beginPath();
    g.moveTo(0, 512);
    g.lineTo(0, 412);
    for (let x = 0; x <= 2048; x += 36) {
      const y = 398 + Math.sin(x * 0.0065 + 1.1) * 24 + Math.cos(x * 0.019) * 10;
      g.lineTo(x, y);
    }
    g.lineTo(2048, 512);
    g.closePath();
    g.fill();

    // Faint low-rise suburban roofs along valley floor
    skyline('#6c7972', 16, 46, 0.0, 48, 115, 'gable');
    const valleyHaze = g.createLinearGradient(0, 300, 0, 512);
    valleyHaze.addColorStop(0, 'rgba(214, 229, 242, 0)');
    valleyHaze.addColorStop(1, P.haze);
    g.fillStyle = valleyHaze;
    g.fillRect(0, 300, 2048, 212);
  } else if (L === 'elevated_neon') {
    // 16:29 overcast post-rain California 2015 horizon: bright layered clouds, foothills, glass towers & skyway arcs
    g.fillStyle = 'rgba(235, 242, 248, 0.45)';
    for (let i = 0; i < 16; i++) {
      const cx = 64 + i * 130 + U.rand(-24, 24);
      const cy = U.rand(85, 200);
      const rw = U.rand(90, 175);
      const rh = U.rand(22, 44);
      g.beginPath();
      g.ellipse(cx, cy, rw, rh, 0, 0, Math.PI * 2);
      g.fill();
    }

    g.fillStyle = P.far;
    g.beginPath();
    g.moveTo(0, 512);
    g.lineTo(0, 340);
    for (let x = 0; x <= 2048; x += 64) {
      const y = 326 + Math.sin(x * 0.0042) * 32 + Math.cos(x * 0.011) * 14;
      g.lineTo(x, y);
    }
    g.lineTo(2048, 512);
    g.closePath();
    g.fill();

    // Sleek distant 2015 glass towers rising from the valley floor
    skyline('#51647a', 45, 130, 0.2, 34, 72);

    g.fillStyle = P.near;
    g.beginPath();
    g.moveTo(0, 512);
    g.lineTo(0, 412);
    for (let x = 0; x <= 2048; x += 36) {
      const y = 398 + Math.sin(x * 0.0065 + 1.1) * 20 + Math.cos(x * 0.019) * 8;
      g.lineTo(x, y);
    }
    g.lineTo(2048, 512);
    g.closePath();
    g.fill();

    // Subtle elevated skyway arcs & hover-traffic streaks
    g.save();
    g.strokeStyle = 'rgba(34, 211, 238, 0.42)';
    g.lineWidth = 2.5;
    g.beginPath();
    g.moveTo(0, 322);
    g.quadraticCurveTo(1024, 268, 2048, 322);
    g.stroke();
    g.strokeStyle = 'rgba(244, 114, 182, 0.36)';
    g.beginPath();
    g.moveTo(0, 354);
    g.quadraticCurveTo(1024, 306, 2048, 354);
    g.stroke();
    g.restore();

    const haze2015 = g.createLinearGradient(0, 290, 0, 512);
    haze2015.addColorStop(0, 'rgba(186, 200, 216, 0)');
    haze2015.addColorStop(1, P.haze);
    g.fillStyle = haze2015;
    g.fillRect(0, 290, 2048, 222);
  } else if (L === 'dystopian_casino') {
    skyline(P.far, 70, 210, 0.25, 45, 95);
    // Distant industrial smokestacks & glowing crimson-amber smog
    for (let i = 0; i < 6; i++) {
      const sx = 240 + i * 310 + U.rand(-30, 30);
      g.fillStyle = '#14090e';
      g.fillRect(sx, 220, 22, 292);
      const fg = g.createRadialGradient(sx + 11, 216, 2, sx + 11, 216, 52);
      fg.addColorStop(0, 'rgba(255, 220, 120, 0.78)');
      fg.addColorStop(0.4, 'rgba(255, 72, 48, 0.42)');
      fg.addColorStop(1, 'rgba(80, 15, 20, 0)');
      g.fillStyle = fg;
      g.beginPath();
      g.arc(sx + 11, 216, 52, 0, Math.PI * 2);
      g.fill();
    }
    const smog = g.createLinearGradient(0, 260, 0, 512);
    smog.addColorStop(0, 'rgba(43, 16, 24, 0)');
    smog.addColorStop(1, P.haze);
    g.fillStyle = smog;
    g.fillRect(0, 260, 2048, 252);
    skyline(P.near, 45, 140, 0.28);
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

  // Feather top and lateral edges so backdrop planes blend seamlessly into the sky dome
  g.save();
  g.globalCompositeOperation = 'destination-in';
  const vMask = g.createLinearGradient(0, 0, 0, 64);
  vMask.addColorStop(0, 'rgba(0, 0, 0, 0)');
  vMask.addColorStop(1, 'rgba(0, 0, 0, 1)');
  g.fillStyle = vMask;
  g.fillRect(0, 0, 2048, 64);

  const hMask = g.createLinearGradient(0, 0, 2048, 0);
  hMask.addColorStop(0, 'rgba(0, 0, 0, 0)');
  hMask.addColorStop(0.04, 'rgba(0, 0, 0, 1)');
  hMask.addColorStop(0.96, 'rgba(0, 0, 0, 1)');
  hMask.addColorStop(1, 'rgba(0, 0, 0, 0)');
  g.fillStyle = hMask;
  g.fillRect(0, 0, 2048, 512);
  g.restore();

  return canvasTex(c);
}

export const BACKDROPS: THREE.CanvasTexture[] = ERAS.map(makeBackdrop);
