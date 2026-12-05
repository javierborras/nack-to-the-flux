import { drawCafeArcadeOverlay } from '../arcade/cafeArcadeController';
import { AudioFX } from '../audio/engine';
import { LORE_CONFIG, type EraConfig } from '../config/lore.config';
import { $, U, V3 } from '../core/math';
import { PARAMS, THRESHOLD } from '../core/params';
import { ERAS, G, MODE, unlocked } from '../core/state';
import { cosmos } from '../render/cosmos';
import { fxc, viewport } from '../render/renderer';
import { rifts } from '../render/vfx';
import { S1, toScreen } from '../sim/camera';
import { car } from '../sim/drivetrain';
import { fmt, setStyle, setText } from './hudStore';

const _ringHudPos = V3();
const _ringHudMeta = { scale: 1, isFlux: false };

let _jumpSegs: HTMLCollection | null = null;
let _paperSegs: HTMLCollection | null = null;
let _cellEls: HTMLCollection | null = null;
let _lastStab = -1;
let _lastPapers = -1;
let _lastLives = -1;

const fmtEra = (e: EraConfig): string => e.dateLabel;

let onSelectEra: ((idx: number) => void) | null = null;
export function setOnEraSelect(cb: (idx: number) => void): void {
  onSelectEra = cb;
}

export function updateHUD(): void {
  setText('score', String(G.score).padStart(6, '0'));
  setText('combo', `×${G.combo}`);
  const e = ERAS[G.era];
  const next = ERAS[(G.era + 1) % ERAS.length];
  const prev = ERAS[G.prevEra];
  setText('eraYear', e.year);
  setText('navDest', fmtEra(next));
  setText('navOrig', fmtEra(e));
  setText('navLast', fmtEra(prev));
  setText('jumpLabel', fmt(LORE_CONFIG.hudLabels.jumpPrefix, { year: next.year }));
  if (_lastStab !== G.stab) {
    _lastStab = G.stab;
    _jumpSegs ??= $('jumpSegs').children;
    for (let i = 0; i < 3; i++) _jumpSegs[i].classList.toggle('on', i < G.stab);
  }
  if (_lastPapers !== G.newspapers) {
    _lastPapers = G.newspapers;
    _paperSegs ??= $('paperSegs').children;
    for (let i = 0; i < 3; i++) _paperSegs[i].classList.toggle('on', i < G.newspapers);
  }
  const mph = car.active ? Math.min(THRESHOLD, Math.floor(car.mph)) : 0;
  setText('mph', String(mph).padStart(2, '0'));
  setStyle('mph', 'color', mph >= 80 ? '#ff5d73' : mph >= 65 ? '#ffb547' : '#5fd4ff');
  setStyle('mphBar', 'width', `${(mph / THRESHOLD) * 100}%`);
  setText('gear', car.active ? (car.shift > 0 ? '·' : String(car.gear)) : 'N');
  const rpm = car.active ? Math.round(car.rpm / 50) * 50 : 0;
  setText('rpm', String(rpm));
  setStyle('rpmBar', 'width', `${U.clamp(rpm / 7000, 0, 1) * 100}%`);
  if (_lastLives !== G.lives) {
    _lastLives = G.lives;
    _cellEls ??= $('cells').children;
    for (let i = 0; i < _cellEls.length; i++) _cellEls[i].classList.toggle('off', i >= G.lives);
  }
  setStyle('riftBar', 'width', `${Math.round(G.riftCharge * 100)}%`);
}

export function renderLogbook(): void {
  const count = ERAS.filter((e) => unlocked.has(e.id)).length;
  setText('logCount', `${count}/${ERAS.length}`);
  setText('menuLogCount', `${count} / ${ERAS.length}`);
  const lg = $('logGrid');
  lg.innerHTML = '';
  const eg = $('eraGrid');
  eg.innerHTML = '';
  ERAS.forEach((e, i) => {
    const on = unlocked.has(e.id);
    const d = document.createElement('div');
    d.className = `log-cell${on ? ' on' : ''}${G.mode !== MODE.TITLE && i === G.era ? ' cur' : ''}`;
    d.textContent = e.year;
    d.title = on ? `${e.place} · ${e.event}` : LORE_CONFIG.hudLabels.lockedLabel;
    lg.appendChild(d);

    const b = document.createElement('button');
    b.type = 'button';
    b.className = `era-btn${on ? ' on' : ''}${i === G.homeEra ? ' sel' : ''}`;
    b.disabled = !on;
    b.innerHTML = `<div class="y">${e.year}</div><div class="p">${on ? e.place : LORE_CONFIG.hudLabels.lockedLabel}</div>`;
    b.title = on
      ? fmt(LORE_CONFIG.hudLabels.eraBtnTitleUnlocked, { year: e.year, title: e.title })
      : LORE_CONFIG.hudLabels.eraBtnTitleLocked;
    if (on) {
      b.addEventListener('click', () => {
        AudioFX.init();
        AudioFX.ui();
        if (onSelectEra) onSelectEra(i);
      });
    }
    eg.appendChild(b);
  });
}

export function renderMenu(kind: 'title' | 'over'): void {
  const over = kind === 'over';
  $('menuBadge').className = over ? 'badge red' : 'badge';
  $('menuBadge').textContent = over ? LORE_CONFIG.gameOverBadge : LORE_CONFIG.subtitleBadge;
  $('menuTitle').innerHTML = over
    ? `${LORE_CONFIG.gameOverTitleMain} <span class="red">${LORE_CONFIG.gameOverTitleAccent}</span>`
    : `${LORE_CONFIG.heroTitleMain} <span>${LORE_CONFIG.heroTitleAccent}</span>`;
  $('menuSub').innerHTML = over
    ? LORE_CONFIG.gameOverDescription
    : LORE_CONFIG.heroDescriptionHtml;
  $('menuTips').classList.toggle('hidden', over);
  $('menuStats').classList.toggle('hidden', !over);
  if (over) {
    setText('stScore', G.score.toLocaleString('es'));
    setText('stCatches', String(G.catches));
    setText('stCombo', `×${G.maxCombo}`);
    setText('stBest', G.best.toLocaleString('es'));
  }
  const cta = over ? LORE_CONFIG.hudLabels.retryCta : LORE_CONFIG.hudLabels.startCta;
  $('startBtn').textContent = `${cta} · ${ERAS[G.homeEra].year}`;
  renderLogbook();
}

let toastTimer = 0;
export function showToast(year: string, title: string, sub: string, warn = false, top = false): void {
  $('toastYear').textContent = year;
  $('toastTitle').textContent = title;
  $('toastSub').textContent = sub;
  $('toast').classList.toggle('warn', warn);
  $('toast').classList.toggle('top', top);
  $('toast').classList.add('show');
  toastTimer = top ? 2.3 : 2.6;
}

export function tickToast(dt: number): void {
  if (toastTimer > 0) {
    toastTimer -= dt;
    if (toastTimer <= 0) $('toast').classList.remove('show');
  }
}

const BRACKET_CORNERS: ReadonlyArray<[number, number]> = [
  [-1, -1],
  [1, -1],
  [1, 1],
  [-1, 1],
];

function isBrightEra(hex: number): boolean {
  const r = (hex >> 16) & 255;
  const g = (hex >> 8) & 255;
  const b = hex & 255;
  return (0.299 * r + 0.587 * g + 0.114 * b) / 255 > 0.42;
}

function brackets(x: number, y: number, half: number, color: string, alpha = 1): void {
  const l = Math.max(7, half * 0.38);
  fxc.save();
  fxc.lineJoin = 'miter';
  fxc.lineCap = 'square';
  fxc.beginPath();
  for (let i = 0; i < 4; i++) {
    const sx = BRACKET_CORNERS[i][0];
    const sy = BRACKET_CORNERS[i][1];
    fxc.moveTo(x + sx * half, y + sy * (half - l));
    fxc.lineTo(x + sx * half, y + sy * half);
    fxc.lineTo(x + sx * (half - l), y + sy * half);
  }
  fxc.globalAlpha = alpha * 0.82;
  fxc.strokeStyle = 'rgba(3, 6, 12, 0.85)';
  fxc.lineWidth = 3.6;
  fxc.stroke();
  fxc.globalAlpha = alpha;
  fxc.strokeStyle = color;
  fxc.lineWidth = 1.8;
  fxc.stroke();
  fxc.restore();
}

function traceReticleTicks(invActive: boolean): void {
  fxc.beginPath();
  for (let i = 0; i < 4; i++) {
    fxc.rotate(Math.PI / 2);
    fxc.moveTo(20, 0);
    fxc.lineTo(28, 0);
    if (invActive) {
      fxc.moveTo(22, -4);
      fxc.lineTo(17, 0);
      fxc.lineTo(22, 4);
    }
  }
}

function label(
  x: number,
  y: number,
  text: string,
  color: string,
  size = 11,
  align: CanvasTextAlign = 'left',
  maxWidth?: number
): void {
  fxc.font = `600 ${size}px "JetBrains Mono", monospace`;
  fxc.textAlign = align;
  fxc.fillStyle = 'rgba(0, 0, 0, 0.82)';
  if (maxWidth !== undefined) fxc.fillText(text, x + 1, y + 1, maxWidth);
  else fxc.fillText(text, x + 1, y + 1);
  fxc.fillStyle = color;
  if (maxWidth !== undefined) fxc.fillText(text, x, y, maxWidth);
  else fxc.fillText(text, x, y);
}

export function drawOverlay(): void {
  const { W, H } = viewport;
  fxc.clearRect(0, 0, W, H);
  if (G.mode === MODE.ARCADE) {
    drawCafeArcadeOverlay(fxc);
    return;
  }
  const playing = G.mode === MODE.PLAYING || G.mode === MODE.PAUSED;
  if (playing) {
    const L = G.lock;
    for (const rf of rifts.list) {
      if (!rf.alive) continue;
      toScreen(rf.p, 3.2, S1);
      if (S1.on) {
        label(S1.x, S1.y + S1.r + 18, LORE_CONFIG.overlayLabels.absorbRift, '#d8b4fe', 10, 'center');
      }
    }
    for (const p of G.powerups) {
      toScreen(p.pos, 0.9, S1);
      if (!S1.on) continue;
      const col = p.type === 'cell' ? '#ffd08a' : '#f472b6';
      const half = Math.max(14, S1.r * 1.3) * (L.target === p ? 1 - L.p * 0.3 : 1);
      brackets(S1.x, S1.y, half, col, 0.85);
      label(
        S1.x + half + 6,
        S1.y - half + 9,
        p.type === 'cell' ? LORE_CONFIG.overlayLabels.cellTag : LORE_CONFIG.overlayLabels.slowMoTag,
        col,
        10
      );
    }
    for (const np of G.newspaperEntities) {
      toScreen(np.pos, 1.0, S1);
      if (!S1.on) continue;
      const half = Math.max(18, S1.r * 1.35) * (L.target === np ? 1 - L.p * 0.28 : 1);
      brackets(S1.x, S1.y, half, '#fde68a', 0.92);
      label(
        S1.x + half + 6,
        S1.y - half + 10,
        fmt(LORE_CONFIG.overlayLabels.newspaperTag, { count: Math.min(3, G.newspapers + 1) }),
        '#fde68a',
        10
      );
    }
    if (G.trainBonus.active) {
      const B = G.trainBonus;
      const od = B.overdrive > 0;
      const phaseCol = B.phase === 3 ? '#ff5d73' : B.phase === 2 ? '#fb923c' : '#fde047';
      const urgentClock = B.timeLeft < 3.5;

      fxc.strokeStyle = od
        ? `rgba(255, 69, 96, ${0.38 + Math.sin(G.t * 14) * 0.14})`
        : 'rgba(155, 92, 255, 0.34)';
      fxc.lineWidth = od ? 12 : 10;
      fxc.strokeRect(0, 0, W, H);

      if (B.missFlash > 0) {
        fxc.strokeStyle = `rgba(251, 146, 60, ${B.missFlash * 0.42})`;
        fxc.lineWidth = 18;
        fxc.strokeRect(0, 0, W, H);
      }

      if (od) {
        // Hyperspace radial speed streaks around viewport perimeter
        fxc.save();
        fxc.strokeStyle = 'rgba(255, 130, 145, 0.22)';
        fxc.lineWidth = 1.5;
        const cx0 = W * 0.5;
        const cy0 = H * 0.5;
        const maxR = Math.hypot(cx0, cy0);
        const streakCount = Math.min(22, 12 + B.overdrive * 2);
        for (let i = 0; i < streakCount; i++) {
          const ang = (i / streakCount) * Math.PI * 2 + Math.sin(G.t * 4 + i) * 0.06;
          const phase = (G.t * 2.8 + i * 0.37) % 1;
          const r0 = maxR * (0.62 + phase * 0.22);
          const r1 = maxR * (0.8 + phase * 0.24);
          fxc.beginPath();
          fxc.moveTo(cx0 + Math.cos(ang) * r0, cy0 + Math.sin(ang) * r0);
          fxc.lineTo(cx0 + Math.cos(ang) * r1, cy0 + Math.sin(ang) * r1);
          fxc.stroke();
        }
        fxc.restore();
      }

      const cw = Math.min(440, W - 24);
      const cx = (W - cw) * 0.5;
      const cy = 66;
      const stacked = cw < 370;
      const ch = stacked ? 76 : 62;

      fxc.fillStyle = od ? 'rgba(24, 8, 16, 0.84)' : 'rgba(10, 12, 24, 0.8)';
      fxc.strokeStyle = urgentClock
        ? `rgba(255, 93, 115, ${0.62 + Math.sin(G.t * 14) * 0.32})`
        : od
          ? 'rgba(255, 93, 115, 0.72)'
          : 'rgba(196, 139, 255, 0.48)';
      fxc.lineWidth = urgentClock ? 2.0 : od ? 1.8 : 1.4;
      fxc.beginPath();
      fxc.roundRect(cx, cy, cw, ch, 14);
      fxc.fill();
      fxc.stroke();

      label(
        cx + 14,
        cy + 19,
        od
          ? fmt(LORE_CONFIG.overlayLabels.bonusOverdriveTitle, {
              level: B.overdrive,
              mult: B.speedMult.toFixed(1),
            })
          : LORE_CONFIG.overlayLabels.bonusBannerTitle,
        od ? '#ff99a8' : '#e5d0ff',
        11,
        'left',
        cw - 96
      );
      const timerCol = urgentClock
        ? Math.sin(G.t * 16) > 0
          ? '#ff5d73'
          : '#fde047'
        : od
          ? '#fde047'
          : '#7fe0ff';
      label(cx + cw - 14, cy + 19, `${Math.max(0, B.timeLeft).toFixed(1)} s`, timerCol, 12, 'right');

      // 3-segment Boiler Phase pips (Amarillo -> Naranja -> Rojo)
      const pipW = 14;
      const pipGap = 3;
      const pipY = cy + 30;
      for (let pIdx = 1; pIdx <= 3; pIdx++) {
        const px = cx + 14 + (pIdx - 1) * (pipW + pipGap);
        const pipCol = pIdx === 3 ? '#ff5d73' : pIdx === 2 ? '#fb923c' : '#fde047';
        if (B.phase > pIdx) {
          fxc.fillStyle = pipCol;
        } else if (B.phase === pIdx) {
          fxc.fillStyle = pipCol;
        } else {
          fxc.fillStyle = 'rgba(255, 255, 255, 0.14)';
        }
        fxc.fillRect(px, pipY, pipW, 5);
        if (B.phase === pIdx) {
          fxc.strokeStyle = '#ffffff';
          fxc.lineWidth = 1;
          fxc.strokeRect(px - 0.5, pipY - 0.5, pipW + 1, 6);
        }
      }

      const phaseName =
        B.phase === 3
          ? LORE_CONFIG.overlayLabels.phaseRed
          : B.phase === 2
            ? LORE_CONFIG.overlayLabels.phaseOrange
            : LORE_CONFIG.overlayLabels.phaseYellow;
      const phaseCount =
        B.phase === 1
          ? Math.min(B.tierProgress, B.phaseYellow)
          : B.phase === 2
            ? Math.min(Math.max(0, B.tierProgress - B.phaseYellow), B.phaseOrange)
            : Math.min(Math.max(0, B.tierProgress - B.phaseYellow - B.phaseOrange), B.phaseRed);
      const phaseCap = B.phase === 1 ? B.phaseYellow : B.phase === 2 ? B.phaseOrange : B.phaseRed;
      const extraBadge = B.fluxReady
        ? ` · ${LORE_CONFIG.overlayLabels.fluxReadyBadge}`
        : B.streak >= 2
          ? ` · ${fmt(LORE_CONFIG.overlayLabels.streakBadge, { streak: B.streak })}`
          : '';
      const phaseText = `${phaseName} ${phaseCount}/${phaseCap}${extraBadge}`;
      label(
        cx + 68,
        cy + 36,
        phaseText,
        B.fluxReady ? '#ffe066' : phaseCol,
        10.5,
        'left',
        stacked ? cw - 82 : cw * 0.52
      );

      if (stacked) {
        label(
          cx + 14,
          cy + 54,
          `${LORE_CONFIG.overlayLabels.bonusLogsLabel}: ${B.logs}`,
          '#cbd5e1',
          10.5,
          'left',
          cw * 0.45
        );
        label(
          cx + cw - 14,
          cy + 54,
          `${LORE_CONFIG.overlayLabels.bonusCreditsLabel}: +${B.credits}`,
          '#ffd08a',
          10.5,
          'right',
          cw * 0.48
        );
      } else {
        label(
          cx + cw - 14,
          cy + 36,
          `${LORE_CONFIG.overlayLabels.bonusCreditsLabel}: +${B.credits}`,
          '#ffd08a',
          11,
          'right',
          cw * 0.3
        );
      }

      const bx = cx + 14;
      const bw = cw - 28;
      fxc.fillStyle = 'rgba(255, 255, 255, 0.12)';
      fxc.fillRect(bx, cy + ch - 10, bw, 4);
      fxc.fillStyle = urgentClock ? timerCol : phaseCol;
      fxc.fillRect(
        bx,
        cy + ch - 10,
        bw * U.clamp(B.timeLeft / Math.max(1, B.duration), 0, 1),
        4
      );

      if (cosmos.getNextRing(_ringHudPos, _ringHudMeta)) {
        toScreen(_ringHudPos, 4.4 * _ringHudMeta.scale, S1);
        if (S1.on) {
          const half = Math.max(18, Math.min(54, S1.r));
          if (_ringHudMeta.isFlux) {
            const pulse = 1 + Math.sin(G.t * 14) * 0.08;
            brackets(S1.x, S1.y, half * pulse, '#ffe066', 0.95);
            brackets(S1.x, S1.y, half * 0.78 * pulse, '#5ef2ff', 0.85);
            label(
              S1.x,
              S1.y - half - 10,
              LORE_CONFIG.overlayLabels.cosmicFluxTag,
              '#ffe066',
              10.5,
              'center'
            );
          } else {
            brackets(S1.x, S1.y, half, phaseCol, 0.72);
            label(
              S1.x,
              S1.y - half - 8,
              fmt(LORE_CONFIG.overlayLabels.cosmicRingTag, { next: B.logs + 1 }),
              phaseCol,
              10,
              'center'
            );
          }
        }
      }
      if (toastTimer <= 0) {
        const hintText =
          G.inputMode === 'touch'
            ? LORE_CONFIG.overlayLabels.bonusFlightHintTouch
            : LORE_CONFIG.overlayLabels.bonusFlightHint;
        label(W / 2, cy + ch + 18, hintText, '#cbd5e1', W < 460 ? 10 : 11, 'center');
      }
    }
    for (const d of G.drones) {
      toScreen(d.pos, 1.1, S1);
      if (!S1.on) continue;
      fxc.strokeStyle = 'rgba(255,93,115,0.7)';
      fxc.lineWidth = 1.2;
      fxc.beginPath();
      fxc.arc(S1.x, S1.y, Math.max(12, S1.r) + 6, 0, Math.PI * 2);
      fxc.stroke();
      label(S1.x, S1.y + Math.max(12, S1.r) + 20, LORE_CONFIG.overlayLabels.avoidDrone, '#ff8c9c', 9, 'center');
    }
    for (const inv of G.inverters) {
      toScreen(inv.pos, 1.15, S1);
      if (!S1.on) continue;
      const rad = Math.max(14, S1.r) + 7 + Math.sin(G.t * 10 + inv.seed) * 2;
      fxc.save();
      fxc.translate(S1.x, S1.y);
      fxc.rotate(G.t * 1.8 + inv.seed);
      fxc.strokeStyle = 'rgba(232,121,249,0.88)';
      fxc.lineWidth = 1.6;
      fxc.beginPath();
      fxc.moveTo(0, -rad);
      fxc.lineTo(rad, 0);
      fxc.lineTo(0, rad);
      fxc.lineTo(-rad, 0);
      fxc.closePath();
      fxc.stroke();
      fxc.restore();
      label(S1.x, S1.y + rad + 16, LORE_CONFIG.overlayLabels.avoidInverter, '#f0abfc', 9, 'center');
    }
    for (const alm of G.almanacs) {
      toScreen(alm.pos, 1.05, S1);
      if (!S1.on) continue;
      const rad = Math.max(14, S1.r) + 6;
      fxc.save();
      fxc.translate(S1.x, S1.y);
      fxc.rotate(-G.t * 2.2 + alm.seed);
      fxc.strokeStyle = 'rgba(251,191,36,0.9)';
      fxc.lineWidth = 1.6;
      fxc.strokeRect(-rad * 0.85, -rad * 0.85, rad * 1.7, rad * 1.7);
      fxc.restore();
      label(S1.x, S1.y + rad + 16, LORE_CONFIG.overlayLabels.avoidAlmanac, '#fcd34d', 9, 'center');
    }
    if (car.active && car.phase === 'run') {
      toScreen(car.pos, 2.6, S1);
      if (S1.on) {
        const mph = Math.min(THRESHOLD, Math.floor(car.mph));
        const col = mph >= 84 ? '#ff5d73' : mph >= 75 ? '#ffb547' : '#7fe0ff';
        const locking = L.target === 'car';
        const half = Math.max(22, S1.r * 1.05) * (locking ? 1 - L.p * 0.28 : 1);
        const jitter = mph >= 84 ? (Math.random() - 0.5) * 2 : 0;
        brackets(S1.x + jitter, S1.y + jitter, half, col, 0.95);
        label(S1.x + half + 8, S1.y - half + 10, `${mph} ${LORE_CONFIG.hudLabels.speedUnit}`, col, 12);
        label(
          S1.x + half + 8,
          S1.y - half + 25,
          `${Math.round(S1.d)} ${LORE_CONFIG.overlayLabels.distanceUnit} · ${LORE_CONFIG.overlayLabels.gearPrefix}${car.gear}`,
          'rgba(220,230,240,0.75)',
          10
        );
        if (locking) {
          fxc.lineCap = 'round';
          fxc.beginPath();
          fxc.arc(S1.x, S1.y, half * 1.25, -Math.PI / 2, -Math.PI / 2 + Math.PI * 2 * L.p);
          fxc.strokeStyle = 'rgba(3, 6, 12, 0.82)';
          fxc.lineWidth = 5.0;
          fxc.stroke();
          fxc.strokeStyle = col;
          fxc.lineWidth = 2.6;
          fxc.stroke();
          fxc.lineCap = 'butt';
        }
        if (PARAMS.showHitboxes) {
          const vpScale = U.clamp(Math.min(W, H) / 800, 0.55, 1.0);
          fxc.strokeStyle = 'rgba(74,222,128,0.8)';
          fxc.lineWidth = 1;
          fxc.beginPath();
          fxc.arc(S1.x, S1.y, Math.max(S1.r, 18 * vpScale) + 14 * vpScale, 0, Math.PI * 2);
          fxc.stroke();
        }
      }
    }

    if (G.retJumpFx.t > 0) {
      const jf = G.retJumpFx.t / 0.38;
      fxc.save();
      fxc.globalAlpha = jf * 0.85;
      fxc.strokeStyle = G.retJumpFx.color;
      fxc.lineWidth = 1.5;
      fxc.setLineDash([6, 6]);
      fxc.beginPath();
      fxc.moveTo(G.retJumpFx.fromX, G.retJumpFx.fromY);
      fxc.lineTo(G.retJumpFx.toX, G.retJumpFx.toY);
      fxc.stroke();
      fxc.setLineDash([]);
      fxc.beginPath();
      fxc.arc(G.retJumpFx.toX, G.retJumpFx.toY, 16 + (1 - jf) * 32, 0, Math.PI * 2);
      fxc.stroke();
      fxc.restore();
    }

    if (!G.trainBonus.active) {
      const r = G.ret;
      const inter = G.interference > 0;
      const invActive = G.inversion > 0;
      const paradoxActive = G.paradoxDelay > 0;
      const boilerActive = G.superBoiler.timeLeft > 0 && G.superBoiler.tier > 0;

    if (paradoxActive) {
      fxc.save();
      fxc.globalAlpha = 0.48;
      fxc.strokeStyle = '#fbbf24';
      fxc.lineWidth = 1.4;
      fxc.setLineDash([4, 5]);
      fxc.beginPath();
      fxc.moveTo(G.retGhost.x, G.retGhost.y);
      fxc.lineTo(r.x, r.y);
      fxc.stroke();
      fxc.setLineDash([]);
      fxc.beginPath();
      fxc.arc(G.retGhost.x, G.retGhost.y, 11, 0, Math.PI * 2);
      fxc.stroke();
      fxc.restore();
    }
    const touchStandby = G.inputMode === 'touch' && !G.touchActive;
    const boilerCol =
      G.superBoiler.tier >= 3 ? '#ff6b8b' : G.superBoiler.tier === 2 ? '#fb923c' : '#fde047';
    const rc = invActive
      ? '#e879f9'
      : inter
        ? '#ff5d73'
        : L.target
          ? '#ffffff'
          : boilerActive
            ? boilerCol
            : '#7fe0ff';
    if (inter) {
      const gx = Math.sin(G.t * 47) * 5.5;
      const gy = Math.cos(G.t * 53) * 3.5;
      fxc.save();
      fxc.globalAlpha = 0.55;
      fxc.lineWidth = 1.5;
      fxc.strokeStyle = '#5fd4ff';
      fxc.beginPath();
      fxc.arc(r.x - gx, r.y - gy, 15, 0, Math.PI * 2);
      fxc.stroke();
      fxc.strokeStyle = '#ff5d73';
      fxc.beginPath();
      fxc.arc(r.x + gx, r.y + gy, 15, 0, Math.PI * 2);
      fxc.stroke();
      // Electric EMP static sparks around reticle
      for (let s = 0; s < 3; s++) {
        const ang = G.t * 9 + s * 2.1 + Math.sin(G.t * 31 + s) * 0.8;
        const r0 = 17;
        const r1 = 26 + ((s * 7 + Math.floor(G.t * 24)) % 10);
        const mx = r.x + Math.cos(ang + 0.14) * ((r0 + r1) * 0.5);
        const my = r.y + Math.sin(ang - 0.14) * ((r0 + r1) * 0.5);
        fxc.strokeStyle = s === 0 ? '#7fe0ff' : '#ff6b8b';
        fxc.globalAlpha = 0.78;
        fxc.lineWidth = 1.4;
        fxc.beginPath();
        fxc.moveTo(r.x + Math.cos(ang) * r0, r.y + Math.sin(ang) * r0);
        fxc.lineTo(mx, my);
        fxc.lineTo(r.x + Math.cos(ang + 0.08) * r1, r.y + Math.sin(ang + 0.08) * r1);
        fxc.stroke();
      }
      fxc.restore();
    }
    const brightEra = isBrightEra(ERAS[G.era].palette.fog);
    const baseAlpha = touchStandby ? (brightEra ? 0.65 : 0.55) : 1;
    fxc.save();
    fxc.translate(r.x, r.y);
    fxc.globalAlpha = baseAlpha;
    fxc.lineCap = 'round';
    fxc.lineJoin = 'round';

    fxc.fillStyle = brightEra ? 'rgba(3, 6, 12, 0.22)' : 'rgba(3, 6, 12, 0.14)';
    fxc.beginPath();
    fxc.arc(0, 0, 15, 0, Math.PI * 2);
    fxc.fill();

    if (boilerActive && G.superBoiler.tier >= 2) {
      fxc.save();
      fxc.rotate(-G.t * 1.6);
      fxc.globalAlpha = baseAlpha * (touchStandby ? 0.55 : 0.72);
      fxc.setLineDash([7, 5]);
      fxc.beginPath();
      fxc.arc(0, 0, 29, 0, Math.PI * 2);
      fxc.strokeStyle = 'rgba(3, 6, 12, 0.82)';
      fxc.lineWidth = 4.2;
      fxc.stroke();
      fxc.strokeStyle = boilerCol;
      fxc.lineWidth = 2.0;
      fxc.stroke();
      fxc.restore();
    }

    fxc.rotate(invActive ? -G.t * 2.4 : G.t * 0.6);
    const coreW = invActive ? 2.4 : 2.0;
    const caseW = coreW + (brightEra ? 3.2 : 2.6);
    const caseCol = brightEra ? 'rgba(3, 6, 12, 0.95)' : 'rgba(3, 6, 12, 0.85)';

    if (touchStandby) fxc.setLineDash([5, 4]);
    fxc.beginPath();
    fxc.arc(0, 0, 15, 0, Math.PI * 2);
    fxc.strokeStyle = caseCol;
    fxc.lineWidth = caseW;
    fxc.stroke();

    if (!brightEra) {
      fxc.globalAlpha = baseAlpha * 0.22;
      fxc.strokeStyle = rc;
      fxc.lineWidth = coreW + 5;
      fxc.stroke();
      fxc.globalAlpha = baseAlpha;
    }

    fxc.strokeStyle = rc;
    fxc.lineWidth = coreW;
    fxc.stroke();
    fxc.setLineDash([]);

    traceReticleTicks(invActive);
    fxc.strokeStyle = caseCol;
    fxc.lineWidth = caseW;
    fxc.stroke();

    if (!brightEra) {
      fxc.globalAlpha = baseAlpha * 0.22;
      fxc.strokeStyle = rc;
      fxc.lineWidth = coreW + 4;
      fxc.stroke();
      fxc.globalAlpha = baseAlpha;
    }

    fxc.strokeStyle = rc;
    fxc.lineWidth = coreW;
    fxc.stroke();

    fxc.restore();

    fxc.globalAlpha = baseAlpha;
    fxc.fillStyle = 'rgba(3, 6, 12, 0.94)';
    fxc.beginPath();
    fxc.arc(r.x, r.y, 3.5, 0, Math.PI * 2);
    fxc.fill();

    fxc.fillStyle = L.target ? '#ffffff' : rc;
    fxc.beginPath();
    fxc.arc(r.x, r.y, 2.0, 0, Math.PI * 2);
    fxc.fill();
    fxc.globalAlpha = 1;

    if (L.target && L.p > 0) {
      fxc.save();
      fxc.lineCap = 'round';
      fxc.beginPath();
      fxc.arc(r.x, r.y, 22, -Math.PI / 2, -Math.PI / 2 + Math.PI * 2 * L.p);
      fxc.strokeStyle = 'rgba(3, 6, 12, 0.88)';
      fxc.lineWidth = 6.0;
      fxc.stroke();
      fxc.strokeStyle = '#ffffff';
      fxc.lineWidth = 3.0;
      fxc.stroke();
      fxc.restore();
    }
    let retLblY = r.y + 44;
    if (inter) {
      const pulse = 0.24 + Math.sin(G.t * 18) * 0.12;
      fxc.strokeStyle = `rgba(255,93,115,${pulse})`;
      fxc.lineWidth = 8;
      fxc.strokeRect(0, 0, W, H);
      // Chromatic CRT / VHS horizontal signal-tear bands
      for (let i = 0; i < 5; i++) {
        const y = Math.random() * H;
        const h = 1.5 + Math.random() * 3.5;
        const segW = W * (0.28 + Math.random() * 0.55);
        const segX = Math.random() * (W - segW);
        fxc.fillStyle = `rgba(255,93,115,${0.12 + Math.random() * 0.14})`;
        fxc.fillRect(segX, y, segW, h);
        fxc.fillStyle = `rgba(95,212,255,${0.09 + Math.random() * 0.11})`;
        fxc.fillRect(segX + 5, y + 1, segW * 0.85, Math.max(1, h - 1));
      }
      label(r.x, retLblY, LORE_CONFIG.overlayLabels.interference, '#ff8c9c', 10, 'center');
      retLblY += 14;
    }
    if (invActive) {
      for (let i = 0; i < 5; i++) {
        const y = Math.random() * H;
        fxc.fillStyle = `rgba(232,121,249,${0.05 + Math.random() * 0.07})`;
        fxc.fillRect(0, y, W, 1 + Math.random() * 2);
      }
      fxc.strokeStyle = `rgba(232,121,249,${0.28 + Math.sin(G.t * 14) * 0.14})`;
      fxc.lineWidth = 10;
      fxc.strokeRect(0, 0, W, H);
      label(r.x, retLblY, LORE_CONFIG.overlayLabels.inversionTag, '#f0abfc', 10, 'center');
      retLblY += 14;
    }
    if (paradoxActive) {
      fxc.strokeStyle = `rgba(251,191,36,${0.22 + Math.sin(G.t * 11) * 0.12})`;
      fxc.lineWidth = 8;
      fxc.strokeRect(0, 0, W, H);
      label(r.x, retLblY, LORE_CONFIG.overlayLabels.paradoxTag, '#fcd34d', 10, 'center');
      retLblY += 14;
    }
    if (touchStandby) {
      label(r.x, retLblY, LORE_CONFIG.overlayLabels.touchStandby, '#9fe3ff', 10, 'center');
    }

    let statusY = H - 70;
    const statusSize = W < 460 ? 10 : 11;
    if (inter) {
      label(
        W / 2,
        statusY,
        fmt(LORE_CONFIG.overlayLabels.interferenceHud, { sec: G.interference.toFixed(1) }),
        '#ff8c9c',
        statusSize,
        'center'
      );
      const iw = Math.min(200, W - 48);
      fxc.fillStyle = 'rgba(255,255,255,0.12)';
      fxc.fillRect(W / 2 - iw / 2, statusY + 6, iw, 3);
      fxc.fillStyle = '#ff5d73';
      fxc.fillRect(W / 2 - iw / 2, statusY + 6, iw * U.clamp(G.interference / 2.6, 0, 1), 3);
      statusY -= 24;
    }
    if (G.slowMo > 0) {
      fxc.strokeStyle = 'rgba(127,224,255,0.28)';
      fxc.lineWidth = 8;
      fxc.strokeRect(0, 0, W, H);
      label(
        W / 2,
        statusY,
        fmt(LORE_CONFIG.overlayLabels.slowMoHud, { sec: G.slowMo.toFixed(1) }),
        '#9fe3ff',
        statusSize,
        'center'
      );
      statusY -= 22;
    }
    if (invActive) {
      label(
        W / 2,
        statusY,
        fmt(LORE_CONFIG.overlayLabels.inversionHud, { sec: G.inversion.toFixed(1) }),
        '#f0abfc',
        statusSize,
        'center'
      );
      statusY -= 22;
    }
    if (paradoxActive) {
      label(
        W / 2,
        statusY,
        fmt(LORE_CONFIG.overlayLabels.paradoxHud, { sec: G.paradoxDelay.toFixed(1) }),
        '#fcd34d',
        statusSize,
        'center'
      );
      statusY -= 22;
    }
    if (boilerActive) {
      const bTpl =
        G.superBoiler.tier >= 3
          ? LORE_CONFIG.overlayLabels.boilerHudT3
          : G.superBoiler.tier === 2
            ? LORE_CONFIG.overlayLabels.boilerHudT2
            : LORE_CONFIG.overlayLabels.boilerHudT1;
      label(
        W / 2,
        statusY,
        fmt(bTpl, { sec: G.superBoiler.timeLeft.toFixed(1) }),
        boilerCol,
        statusSize,
        'center'
      );
      const bw = 220;
      fxc.fillStyle = 'rgba(255,255,255,0.12)';
      fxc.fillRect(W / 2 - bw / 2, statusY + 6, bw, 3);
      fxc.fillStyle = boilerCol;
      fxc.fillRect(
        W / 2 - bw / 2,
        statusY + 6,
        bw * U.clamp(G.superBoiler.timeLeft / Math.max(1, G.superBoiler.duration), 0, 1),
        3
      );
    }
    }
  }

  for (const p of G.popups) {
    toScreen(p.pos, 1, S1);
    if (!S1.on) continue;
    const f = p.life / p.max;
    fxc.globalAlpha = Math.min(1, f * 1.6);
    fxc.font = `700 ${p.size}px Inter, sans-serif`;
    fxc.textAlign = 'center';
    fxc.fillStyle = p.color;
    fxc.shadowColor = 'rgba(0,0,0,0.85)';
    fxc.shadowBlur = 8;
    fxc.fillText(p.text, S1.x, S1.y + p.dy - (1 - f) * 46);
    fxc.shadowBlur = 0;
    fxc.globalAlpha = 1;
  }

  if (G.flashA > 0) {
    fxc.globalAlpha = G.flashA;
    fxc.fillStyle = G.flashCol;
    fxc.fillRect(0, 0, W, H);
    fxc.globalAlpha = 1;
  }
}
