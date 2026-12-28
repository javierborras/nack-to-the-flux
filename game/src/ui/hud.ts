import { AudioFX } from '../audio/engine';
import { LORE_CONFIG, type EraConfig } from '../config/lore.config';
import { eventBus } from '../core/eventBus';
import { U } from '../core/math';
import { THRESHOLD } from '../core/params';
import { ERAS, G, MODE, unlocked } from '../core/state';
import { car } from '../sim/drivetrain';
import { $ } from './dom';
import { fmt, setStyle, setText } from './hudStore';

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

let hudSubsInit = false;
export function initHudSubscribers(): void {
  if (hudSubsInit) return;
  hudSubsInit = true;
  eventBus.on('hud:dirty', () => updateHUD());
  eventBus.on('logbook:dirty', () => renderLogbook());
  eventBus.on('toast:show', ({ year, title, sub, warn, top }) => {
    showToast(year, title, sub, warn, top);
  });
  eventBus.on('menu:render', ({ kind }) => renderMenu(kind));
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
    d.setAttribute('role', 'listitem');
    d.tabIndex = 0;
    d.setAttribute('aria-current', G.mode !== MODE.TITLE && i === G.era ? 'true' : 'false');
    d.setAttribute('aria-label', `${e.year} · ${d.title}`);
    lg.appendChild(d);

    const b = document.createElement('button');
    b.type = 'button';
    b.className = `era-btn${on ? ' on' : ''}${i === G.homeEra ? ' sel' : ''}`;
    b.disabled = !on;
    b.innerHTML = `<div class="y">${e.year}</div><div class="p">${on ? e.place : LORE_CONFIG.hudLabels.lockedLabel}</div>`;
    b.title = on
      ? fmt(LORE_CONFIG.hudLabels.eraBtnTitleUnlocked, { year: e.year, title: e.title })
      : LORE_CONFIG.hudLabels.eraBtnTitleLocked;
    b.setAttribute('aria-pressed', String(i === G.homeEra));
    b.setAttribute('aria-label', b.title);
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
export function isToastActive(): boolean {
  return toastTimer > 0;
}

export function showToast(year: string, title: string, sub: string, warn = false, top = false): void {
  const overModal =
    !$('menu').classList.contains('hidden') ||
    !$('profileModal').classList.contains('hidden') ||
    !$('pause').classList.contains('hidden');
  $('toastYear').textContent = year;
  $('toastTitle').textContent = title;
  $('toastSub').textContent = sub;
  $('toast').classList.toggle('warn', warn);
  $('toast').classList.toggle('top', top);
  $('toast').classList.toggle('modal-toast', overModal && !top);
  $('toast').classList.add('show');
  toastTimer = warn ? 4.5 : top ? 2.3 : 2.6;
}

export function tickToast(dt: number): void {
  if (toastTimer > 0) {
    toastTimer -= dt;
    if (toastTimer <= 0) $('toast').classList.remove('show');
  }
}
