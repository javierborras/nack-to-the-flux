import * as THREE from 'three';
import { LORE_CONFIG, type EraConfig } from '../config/lore.config';
import { $ } from './math';
import { Store } from './store';

export const MODE = {
  BOOT: 'BOOT',
  INTRO: 'INTRO',
  TITLE: 'TITLE',
  PLAYING: 'PLAYING',
  PAUSED: 'PAUSED',
  OVER: 'OVER',
  SHOWCASE: 'SHOWCASE',
  ARCADE: 'ARCADE',
} as const;

export type GameMode = (typeof MODE)[keyof typeof MODE];

export const ERAS: readonly EraConfig[] = LORE_CONFIG.eras;

const resolvedBase = ERAS.findIndex((e) => e.id === LORE_CONFIG.baseEraId);
export const BASE_ERA = resolvedBase >= 0 ? resolvedBase : ERAS.length - 1;

export const unlocked = new Set<string>(Store.get<string[]>('unlocked', [ERAS[BASE_ERA].id, '1885', '1985_plaza', '2015_neon']));
unlocked.add(ERAS[BASE_ERA].id);
unlocked.add('1885');
unlocked.add('1985_plaza');
unlocked.add('2015_neon');

export type LockTarget = 'car' | 'train' | PowerupEntity | NewspaperEntity | null;
export type HazardKind = '' | 'drone' | 'almanac' | 'inverter';
export type InputMode = 'pointer' | 'touch';

export interface PowerupEntity {
  type: 'cell' | 'aero';
  pos: THREE.Vector3;
  mesh: THREE.Group;
  life: number;
  phase: number;
}

export interface NewspaperEntity {
  type: 'newspaper';
  pos: THREE.Vector3;
  vel: THREE.Vector3;
  mesh: THREE.Group;
  life: number;
  maxLife: number;
  phase: number;
  dir: number;
}

export interface DroneEntity {
  pos: THREE.Vector3;
  vel: THREE.Vector3;
  mesh: THREE.Group;
  life: number;
  seed: number;
}

export interface InverterEntity {
  pos: THREE.Vector3;
  vel: THREE.Vector3;
  mesh: THREE.Group;
  life: number;
  seed: number;
}

export interface AlmanacEntity {
  pos: THREE.Vector3;
  vel: THREE.Vector3;
  mesh: THREE.Group;
  life: number;
  seed: number;
  spinX: number;
  spinY: number;
  spinZ: number;
}

export interface TrainBonusState {
  active: boolean;
  timeLeft: number;
  duration: number;
  logs: number;
  redLogs: number;
  overdrive: number;
  speedMult: number;
  credits: number;
  tierProgress: number;
  tierTotal: number;
  phaseYellow: number;
  phaseOrange: number;
  phaseRed: number;
  phase: 1 | 2 | 3;
  streak: number;
  fluxReady: boolean;
  ringScale: number;
  idleTime: number;
  missFlash: number;
  clockTickT: number;
  pos: THREE.Vector3;
  bank: number;
  pitch: number;
  chuff: number;
  smoke: number;
  gravFx: number;
}

export interface SuperBoilerState {
  tier: 0 | 1 | 2 | 3;
  timeLeft: number;
  duration: number;
}

export interface PopupEntity {
  pos: THREE.Vector3;
  text: string;
  color: string;
  size: number;
  life: number;
  max: number;
  dy: number;
}

export interface GameState {
  mode: GameMode;
  t: number;
  score: number;
  best: number;
  lives: number;
  maxLives: number;
  catches: number;
  combo: number;
  maxCombo: number;
  stab: number;
  era: number;
  prevEra: number;
  homeEra: number;
  slowMo: number;
  interference: number;
  inversion: number;
  paradoxDelay: number;
  hitStop: number;
  trauma: number;
  flashA: number;
  flashCol: string;
  riftCharge: number;
  roundDelay: number;
  endTimer: number;
  newspaperTimer: number;
  hazardTimer: number;
  lastHazard: HazardKind;
  randomBonusTimer: number;
  newspapers: number;
  jumpTimer: number;
  stormT: number;
  firstCatch: boolean;
  inputMode: InputMode;
  touchActive: boolean;
  pointer: { x: number; y: number };
  keys: { left: boolean; right: boolean; up: boolean; down: boolean };
  ret: { x: number; y: number };
  retPrev: { x: number; y: number };
  retGhost: { x: number; y: number };
  retOffset: { x: number; y: number };
  retJumpFx: { fromX: number; fromY: number; toX: number; toY: number; t: number; color: string };
  lock: { target: LockTarget; p: number; tick: number };
  popups: PopupEntity[];
  powerups: PowerupEntity[];
  newspaperEntities: NewspaperEntity[];
  almanacs: AlmanacEntity[];
  drones: DroneEntity[];
  inverters: InverterEntity[];
  trainBonus: TrainBonusState;
  superBoiler: SuperBoilerState;
  absorbSfx: number;
  intro: { t: number; act: number; camAct: number; fired: Record<string, boolean>; charge: number };
  fovKick: number;
  debug: boolean;
  toastT: number;
  drawerOpen: boolean;
  bootReady: boolean;
}

const initialHome = Store.get<number>('homeEra', BASE_ERA);
const validHome =
  Number.isInteger(initialHome) && ERAS[initialHome] && unlocked.has(ERAS[initialHome].id)
    ? initialHome
    : BASE_ERA;

export const G: GameState = {
  mode: MODE.BOOT,
  t: 0,
  score: 0,
  best: Store.get<number>('best', 0),
  lives: 3,
  maxLives: 3,
  catches: 0,
  combo: 1,
  maxCombo: 1,
  stab: 0,
  era: validHome,
  prevEra: validHome,
  homeEra: validHome,
  slowMo: 0,
  interference: 0,
  inversion: 0,
  paradoxDelay: 0,
  hitStop: 0,
  trauma: 0,
  flashA: 0,
  flashCol: '#ffffff',
  riftCharge: 0,
  roundDelay: 0,
  endTimer: 0,
  newspaperTimer: 5.5,
  hazardTimer: 5.0,
  lastHazard: '',
  randomBonusTimer: 32,
  newspapers: 0,
  jumpTimer: -1,
  stormT: 6,
  firstCatch: false,
  inputMode:
    typeof window !== 'undefined' && window.matchMedia?.('(pointer: coarse)').matches
      ? 'touch'
      : 'pointer',
  touchActive: false,
  pointer: { x: window.innerWidth / 2, y: window.innerHeight / 2 },
  keys: { left: false, right: false, up: false, down: false },
  ret: { x: window.innerWidth / 2, y: window.innerHeight / 2 },
  retPrev: { x: window.innerWidth / 2, y: window.innerHeight / 2 },
  retGhost: { x: window.innerWidth / 2, y: window.innerHeight / 2 },
  retOffset: { x: 0, y: 0 },
  retJumpFx: { fromX: 0, fromY: 0, toX: 0, toY: 0, t: 0, color: '#7fe0ff' },
  lock: { target: null, p: 0, tick: 0 },
  popups: [],
  powerups: [],
  newspaperEntities: [],
  almanacs: [],
  drones: [],
  inverters: [],
  trainBonus: {
    active: false,
    timeLeft: 0,
    duration: 15,
    logs: 0,
    redLogs: 0,
    overdrive: 0,
    speedMult: 1,
    credits: 0,
    tierProgress: 0,
    tierTotal: 7,
    phaseYellow: 2,
    phaseOrange: 2,
    phaseRed: 3,
    phase: 1,
    streak: 0,
    fluxReady: false,
    ringScale: 1,
    idleTime: 0,
    missFlash: 0,
    clockTickT: 0,
    pos: new THREE.Vector3(),
    bank: 0,
    pitch: 0,
    chuff: 0,
    smoke: 0,
    gravFx: 0,
  },
  superBoiler: {
    tier: 0,
    timeLeft: 0,
    duration: 0,
  },
  absorbSfx: 0,
  intro: { t: 0, act: -1, camAct: -1, fired: {}, charge: 0 },
  fovKick: 0,
  debug: false,
  toastT: 0,
  drawerOpen: false,
  bootReady: false,
};

/** Resets transient cosmic train bonus fields in-place (zero-GC). */
export function resetTrainBonusState(b: TrainBonusState): void {
  b.active = false;
  b.timeLeft = 0;
  b.duration = 15;
  b.logs = 0;
  b.redLogs = 0;
  b.overdrive = 0;
  b.speedMult = 1;
  b.credits = 0;
  b.tierProgress = 0;
  b.tierTotal = 7;
  b.phaseYellow = 2;
  b.phaseOrange = 2;
  b.phaseRed = 3;
  b.phase = 1;
  b.streak = 0;
  b.fluxReady = false;
  b.ringScale = 1;
  b.idleTime = 0;
  b.missFlash = 0;
  b.clockTickT = 0;
  b.bank = 0;
  b.pitch = 0;
  b.chuff = 0;
  b.smoke = 0;
  b.gravFx = 0;
}

/** Centralized FSM transition handler. */
export function setMode(m: GameMode, canvasEl: HTMLCanvasElement): void {
  G.mode = m;
  document.body.classList.toggle('cine', m === MODE.INTRO);
  document.body.classList.toggle('showcase', m === MODE.SHOWCASE);
  document.body.classList.toggle('arcade', m === MODE.ARCADE);
  $('intro').classList.toggle('hidden', m !== MODE.INTRO);
  $('hud').classList.toggle('dim', !(m === MODE.PLAYING || m === MODE.PAUSED));
  $('jumpMeter').classList.toggle('dim', !(m === MODE.PLAYING || m === MODE.PAUSED));
  const pm = document.getElementById('paperMeter');
  if (pm) pm.classList.toggle('dim', !(m === MODE.PLAYING || m === MODE.PAUSED));
  $('menu').classList.toggle('hidden', !(m === MODE.TITLE || m === MODE.OVER));
  $('pause').classList.toggle('hidden', m !== MODE.PAUSED);
  const sb = document.getElementById('showcaseBar');
  if (sb) sb.classList.toggle('hidden', m !== MODE.SHOWCASE);
  const ah = document.getElementById('arcadeHud');
  if (ah) ah.classList.toggle('hidden', m !== MODE.ARCADE);
  canvasEl.style.cursor = m === MODE.PLAYING ? 'none' : m === MODE.SHOWCASE ? 'grab' : 'default';
  if (m !== MODE.PLAYING && m !== MODE.PAUSED) $('hint').classList.add('dim');
}
