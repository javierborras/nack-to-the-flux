import * as THREE from 'three';
import { LORE_CONFIG } from '../config/lore.config';
import { eventBus } from '../core/eventBus';
import { U } from '../core/math';
import { Store } from '../core/store';
import {
  areWildGunmanImagesReady,
  ensureWildGunmanAssets,
  type OutlawKind,
  type OutlawSprites,
  playWgSound,
  preloadWildGunmanSounds,
  stopAllWgSounds,
  stopWgSound,
  type WildGunmanImageBank,
} from './wildGunmanAssets';

export const WG_WIDTH = 800;
export const WG_HEIGHT = 480;
export const WG_TOTAL_ROUNDS = 8;
export const WG_MAX_LIVES = 3;

const WORLD_WIDTH = 10.0;
const WORLD_HEIGHT = 5.0;
const Y_POSITION = 4.0;

const WALK_SPEED = 1.85;
const TIME_LAUGHING = 1.65;
const TIME_ALTERNATE_LAUGH = 0.42;
const DISTANCE_ALTERNATE_WALK = 0.28;
const TIME_FALLING = 1.8;

export type WgGameMode = 'A' | 'B';
export type WgScreenState = 'ATTRACT' | 'READY' | 'DUEL' | 'ROUND_RESULT' | 'SERIES_OVER';
export type WgRoundOutcome = 'none' | 'win' | 'lose' | 'foul' | 'ammo';
type OutlawState = 'walkLeft' | 'walkRight' | 'stand' | 'unholster' | 'aim' | 'aimWin' | 'fallen';

interface OutlawSpec {
  kind: OutlawKind;
  height: number;
  xRadius: number;
  sliceFallen: number;
}

const OUTLAW_SPECS: readonly OutlawSpec[] = [
  { kind: 'Billy', height: 1.4, xRadius: 0.62, sliceFallen: 1.0 },
  { kind: 'Bob', height: 1.6, xRadius: 0.62, sliceFallen: 0.0 },
  { kind: 'Sheffer', height: 1.7, xRadius: 0.62, sliceFallen: 0.0 },
  { kind: 'Mark', height: 1.4, xRadius: 0.62, sliceFallen: 1.0 },
  { kind: 'Randy', height: 1.6, xRadius: 0.62, sliceFallen: 1.0 },
] as const;

interface OutlawSlot {
  active: boolean;
  spec: OutlawSpec;
  state: OutlawState;
  startedOnLeft: boolean;
  xPosToStop: number;
  xPosition: number;
  yPosition: number;
  timeStanding: number;
  timeToUnholster: number;
  timeToShoot: number;
  accumTime: number;
  hasSaidFire: boolean;
  hasShot: boolean;
  hitFloorPlayed: boolean;
}

function makeOutlawSlot(): OutlawSlot {
  return {
    active: false,
    spec: OUTLAW_SPECS[0],
    state: 'stand',
    startedOnLeft: true,
    xPosToStop: 5,
    xPosition: 0,
    yPosition: Y_POSITION,
    timeStanding: 0.6,
    timeToUnholster: 0.35,
    timeToShoot: 0.5,
    accumTime: 0,
    hasSaidFire: false,
    hasShot: false,
    hitFloorPlayed: false,
  };
}

function createCrtOverlayCanvas(): HTMLCanvasElement {
  const c = document.createElement('canvas');
  c.width = WG_WIDTH;
  c.height = WG_HEIGHT;
  const g = c.getContext('2d')!;

  // Subtle horizontal NES CRT scanlines
  g.fillStyle = 'rgba(0, 0, 0, 0.14)';
  for (let y = 0; y < WG_HEIGHT; y += 3) {
    g.fillRect(0, y, WG_WIDTH, 1);
  }

  // Soft corner bezel vignette
  const rad = g.createRadialGradient(
    WG_WIDTH * 0.5,
    WG_HEIGHT * 0.5,
    WG_HEIGHT * 0.38,
    WG_WIDTH * 0.5,
    WG_HEIGHT * 0.5,
    WG_WIDTH * 0.63
  );
  rad.addColorStop(0, 'rgba(0, 0, 0, 0)');
  rad.addColorStop(0.78, 'rgba(0, 0, 0, 0.12)');
  rad.addColorStop(1, 'rgba(0, 0, 0, 0.52)');
  g.fillStyle = rad;
  g.fillRect(0, 0, WG_WIDTH, WG_HEIGHT);
  return c;
}

function returnSliceBounded(accumTime: number, slicePixmapFallen: number, boundSlice: number): number {
  const t = accumTime + TIME_FALLING * 0.25;
  const quad = -t * (t - TIME_FALLING);
  const norm = quad / (TIME_FALLING * TIME_FALLING * 0.25);
  const slice = slicePixmapFallen * norm;
  return slice < boundSlice ? boundSlice : slice;
}

export class WildGunmanSim {
  readonly canvas: HTMLCanvasElement;
  readonly ctx: CanvasRenderingContext2D;
  readonly texture: THREE.CanvasTexture;

  private readonly bank: WildGunmanImageBank;
  private readonly crtOverlay: HTMLCanvasElement;
  private readonly outlaws: [OutlawSlot, OutlawSlot] = [makeOutlawSlot(), makeOutlawSlot()];

  selectedMode: WgGameMode = 'B';
  screen: WgScreenState = 'ATTRACT';
  score = 0;
  best = Store.get<number>('arcadeBest', 0);
  private seriesStartMs = 0;
  round = 1;
  lives = WG_MAX_LIVES;
  ammo = 2;
  streak = 0;
  victory = false;

  private outcome: WgRoundOutcome = 'none';
  private stateTimer = 0;
  private clock = 0;
  private duelFireElapsed = 0;
  private anySaidFire = false;
  private gunmanTargetSec = 0.65;
  private lastReactionSec = 0;
  private lastReward = 500;
  private zapperFlashT = 0;
  private cursorX = WG_WIDTH * 0.5;
  private cursorY = WG_HEIGHT * 0.52;
  private showSight = false;
  private hasTwoOutlaws = false;

  onShotFired: (() => void) | null = null;
  onOutcomeFx: ((outcome: WgRoundOutcome) => void) | null = null;

  constructor() {
    this.canvas = document.createElement('canvas');
    this.canvas.width = WG_WIDTH;
    this.canvas.height = WG_HEIGHT;
    this.ctx = this.canvas.getContext('2d')!;
    this.ctx.imageSmoothingEnabled = false;

    this.texture = new THREE.CanvasTexture(this.canvas);
    this.texture.colorSpace = THREE.SRGBColorSpace;
    this.texture.minFilter = THREE.LinearFilter;
    this.texture.magFilter = THREE.LinearFilter;
    this.texture.needsUpdate = true;

    this.bank = ensureWildGunmanAssets();
    this.crtOverlay = createCrtOverlayCanvas();
  }

  get isMultiOpponentDuel(): boolean {
    return this.screen === 'DUEL' && this.hasTwoOutlaws;
  }

  /** Read-only snapshot of active duel state and target centers in CRT pixel space. */
  getDuelSnapshot(): {
    anySaidFire: boolean;
    outcome: WgRoundOutcome;
    targets: Array<{ active: boolean; state: string; px: number; py: number }>;
  } {
    return {
      anySaidFire: this.anySaidFire,
      outcome: this.outcome,
      targets: this.outlaws.map((o) => ({
        active: o.active,
        state: o.state,
        px: (o.xPosition / WORLD_WIDTH) * WG_WIDTH,
        py: ((o.yPosition - o.spec.height * 0.5) / WORLD_HEIGHT) * WG_HEIGHT,
      })),
    };
  }

  setSight(px: number, py: number, visible: boolean): void {
    this.cursorX = U.clamp(px, 24, WG_WIDTH - 24);
    this.cursorY = U.clamp(py, 54, WG_HEIGHT - 24);
    this.showSight = visible;

    // On NES Title screen, steering the sight up/down selects GAME A (1 Outlaw) vs GAME B (2 Outlaws)
    if (this.screen === 'ATTRACT' && visible) {
      if (this.cursorY < 290) this.selectedMode = 'A';
      else if (this.cursorY >= 295) this.selectedMode = 'B';
    }
  }

  enterAttract(): void {
    stopAllWgSounds();
    this.selectedMode = 'B';
    this.screen = 'ATTRACT';
    this.round = 1;
    this.lives = WG_MAX_LIVES;
    this.score = 0;
    this.streak = 0;
    this.victory = false;
    this.outcome = 'none';
    this.zapperFlashT = 0;
    this.outlaws[0].active = false;
    this.outlaws[1].active = false;
    preloadWildGunmanSounds();
  }

  startNewSeries(): void {
    preloadWildGunmanSounds();
    stopAllWgSounds();
    this.score = 0;
    this.seriesStartMs = performance.now();
    this.round = 1;
    this.lives = WG_MAX_LIVES;
    this.streak = 0;
    this.victory = false;
    this.outcome = 'none';
    this.zapperFlashT = 0;
    this.beginRound(true);
  }

  private beginRound(firstRound: boolean): void {
    stopWgSound('oneOutlawIntro');
    stopWgSound('twoOutlawsIntro');
    this.outcome = 'none';
    this.anySaidFire = false;
    this.duelFireElapsed = 0;
    this.lastReactionSec = 0;
    this.setupOutlawsForRound(this.round);

    if (firstRound) {
      this.screen = 'READY';
      this.stateTimer = 1.45;
      playWgSound('prepareToPlay', { volume: 0.7 });
    } else {
      // Subsequent rounds walk out immediately like classic NES Wild Gunman
      this.screen = 'DUEL';
      playWgSound(this.hasTwoOutlaws ? 'twoOutlawsIntro' : 'oneOutlawIntro', { volume: 0.65 });
    }
  }

  private setupOutlawsForRound(roundNum: number): void {
    const two = this.selectedMode === 'B';
    this.hasTwoOutlaws = two;
    this.ammo = two ? 4 : 3;

    const firstIdx = Math.floor(Math.random() * OUTLAW_SPECS.length);
    let secondIdx = Math.floor(Math.random() * OUTLAW_SPECS.length);
    if (secondIdx === firstIdx) {
      secondIdx = (firstIdx + 1) % OUTLAW_SPECS.length;
    }

    const firstFromLeft = Math.random() < 0.5;
    const diff = U.clamp((roundNum - 1) / (WG_TOTAL_ROUNDS - 1), 0, 1);
    // Calibrated for joystick-steered aiming: GAME B gives wider draw/shoot windows + staggered 2nd outlaw
    const minUnholster = two ? U.lerp(0.54, 0.30, diff) : U.lerp(0.42, 0.22, diff);
    const maxUnholster = two ? U.lerp(0.68, 0.42, diff) : U.lerp(0.56, 0.32, diff);
    const minShoot = two ? U.lerp(0.82, 0.48, diff) : U.lerp(0.62, 0.36, diff);
    const maxShoot = two ? U.lerp(1.05, 0.62, diff) : U.lerp(0.82, 0.48, diff);
    const baseStand = U.rand(0.50, 0.95);

    const configureSlot = (
      slot: OutlawSlot,
      specIdx: number,
      fromLeft: boolean,
      xStop: number,
      standOffset: number
    ): void => {
      slot.active = true;
      slot.spec = OUTLAW_SPECS[specIdx];
      slot.startedOnLeft = fromLeft;
      slot.state = fromLeft ? 'walkRight' : 'walkLeft';
      slot.xPosToStop = xStop;
      slot.xPosition = fromLeft ? -WORLD_WIDTH * 0.16 : WORLD_WIDTH * 1.16;
      slot.yPosition = Y_POSITION;
      slot.timeStanding = Math.max(0.28, baseStand + standOffset);
      slot.timeToUnholster = U.rand(minUnholster, maxUnholster);
      slot.timeToShoot = U.rand(minShoot, maxShoot);
      slot.accumTime = 0;
      slot.hasSaidFire = false;
      slot.hasShot = false;
      slot.hitFloorPlayed = false;
    };

    if (!two) {
      const xStop = U.rand(WORLD_WIDTH * 0.28, WORLD_WIDTH * 0.72);
      configureSlot(this.outlaws[0], firstIdx, firstFromLeft, xStop, 0);
      this.outlaws[1].active = false;
      this.gunmanTargetSec = this.outlaws[0].timeToUnholster + this.outlaws[0].timeToShoot;
    } else {
      const leftStop = U.rand(WORLD_WIDTH * 0.24, WORLD_WIDTH * 0.40);
      const rightStop = U.rand(WORLD_WIDTH * 0.60, WORLD_WIDTH * 0.76);
      const stagger = U.rand(U.lerp(0.38, 0.24, diff), U.lerp(0.62, 0.40, diff));
      const leftLeads = Math.random() < 0.5;
      configureSlot(this.outlaws[0], firstIdx, true, leftStop, leftLeads ? 0 : stagger);
      configureSlot(this.outlaws[1], secondIdx, false, rightStop, leftLeads ? stagger : 0);
      const lead = leftLeads ? this.outlaws[0] : this.outlaws[1];
      this.gunmanTargetSec = lead.timeToUnholster + lead.timeToShoot;
    }
    this.lastReward = two ? 1000 : 500;
  }

  handleTrigger(px: number, py: number): boolean {
    if (this.screen === 'ATTRACT') {
      this.startNewSeries();
      return true;
    }
    if (this.screen === 'SERIES_OVER') {
      if (this.stateTimer <= 0) {
        this.startNewSeries();
        return true;
      }
      return false;
    }
    if (this.screen !== 'DUEL' || this.ammo <= 0) {
      return false;
    }

    this.ammo--;
    this.zapperFlashT = 0.065;
    playWgSound('shoot', { volume: 0.78 });
    this.onShotFired?.();

    const worldX = (px * WORLD_WIDTH) / WG_WIDTH;
    const worldY = (py * WORLD_HEIGHT) / WG_HEIGHT;

    if (!this.anySaidFire) {
      this.triggerRoundOutcome('foul');
      return true;
    }

    let hitSomething = false;
    for (let i = 0; i < 2; i++) {
      const o = this.outlaws[i];
      if (!o.active || o.state === 'fallen' || o.state === 'aimWin') continue;
      const hitRadX = o.spec.xRadius * 1.12;
      const inX = worldX >= o.xPosition - hitRadX && worldX <= o.xPosition + hitRadX;
      const inY = worldY <= o.yPosition + 0.08 && worldY >= o.yPosition - o.spec.height * 1.14;
      if (inX && inY) {
        hitSomething = true;
        o.state = 'fallen';
        o.accumTime = 0;
        o.hasSaidFire = true;
        playWgSound('guyFalling', { volume: 0.7 });

        const reaction = Math.max(0.05, this.duelFireElapsed);
        this.lastReactionSec = reaction;
        const speedBonus =
          reaction < 0.32 ? 600 : reaction < 0.52 ? 350 : reaction < 0.75 ? 150 : 50;
        const mult = Math.min(4, Math.max(1, this.streak + 1));
        this.lastReward = (500 + speedBonus) * mult;
        this.score += this.lastReward;
        if (this.score > this.best) {
          this.best = this.score;
          Store.set('arcadeBest', this.best);
        }
      }
    }

    if (hitSomething) {
      playWgSound('bonusPoint', { volume: 0.55 });
      // Multi-enemy grace: brief startled flinch on surviving outlaw so joystick travel is fair
      for (let i = 0; i < 2; i++) {
        const o = this.outlaws[i];
        if (o.active && (o.state === 'unholster' || o.state === 'aim')) {
          o.accumTime = Math.max(0, o.accumTime - 0.36);
        }
      }
    }

    let allFallen = true;
    for (let i = 0; i < 2; i++) {
      const o = this.outlaws[i];
      if (o.active && o.state !== 'fallen') {
        allFallen = false;
      }
    }

    if (allFallen) {
      this.triggerRoundOutcome('win');
      return true;
    }

    if (this.ammo <= 0) {
      for (let i = 0; i < 2; i++) {
        const o = this.outlaws[i];
        if (o.active && o.state !== 'fallen') {
          o.state = 'aimWin';
          o.hasShot = true;
          o.accumTime = 0;
        }
      }
      this.triggerRoundOutcome('ammo');
    }

    return true;
  }

  private triggerRoundOutcome(outcome: WgRoundOutcome): void {
    this.outcome = outcome;
    this.screen = 'ROUND_RESULT';
    stopWgSound('oneOutlawIntro');
    stopWgSound('twoOutlawsIntro');
    stopWgSound('prepareToShoot');

    if (outcome === 'win') {
      this.streak++;
      this.stateTimer = 2.0;
      playWgSound('youWon', { volume: 0.78 });
    } else {
      this.streak = 0;
      this.lives = Math.max(0, this.lives - 1);
      this.stateTimer = outcome === 'foul' ? 2.1 : 2.35;
      if (outcome === 'foul') {
        playWgSound('foul', { volume: 0.78 });
      } else {
        playWgSound('youLost', { volume: 0.78 });
      }
    }
    this.onOutcomeFx?.(outcome);
  }

  update(dt: number): void {
    this.clock += dt;
    if (this.zapperFlashT > 0) {
      this.zapperFlashT = Math.max(0, this.zapperFlashT - dt);
    }

    if (this.screen === 'READY') {
      this.stateTimer -= dt;
      if (this.stateTimer <= 0) {
        stopWgSound('prepareToPlay');
        this.screen = 'DUEL';
        playWgSound(this.hasTwoOutlaws ? 'twoOutlawsIntro' : 'oneOutlawIntro', { volume: 0.65 });
      }
    } else if (this.screen === 'DUEL') {
      if (this.anySaidFire) {
        this.duelFireElapsed += dt;
      }
      for (let i = 0; i < 2; i++) {
        const o = this.outlaws[i];
        if (!o.active) continue;
        this.updateOutlaw(o, dt);
        if (o.hasShot && this.screen === 'DUEL') {
          this.triggerRoundOutcome('lose');
        }
      }
    } else if (this.screen === 'ROUND_RESULT') {
      this.stateTimer -= dt;
      for (let i = 0; i < 2; i++) {
        const o = this.outlaws[i];
        if (o.active) this.updateOutlaw(o, dt);
      }
      if (this.stateTimer <= 0) {
        if (this.lives <= 0) {
          this.finishSeries(false);
        } else if (this.outcome === 'win') {
          if (this.round >= WG_TOTAL_ROUNDS) {
            this.finishSeries(true);
          } else {
            this.round++;
            this.beginRound(false);
          }
        } else {
          this.beginRound(false);
        }
      }
    } else if (this.screen === 'SERIES_OVER') {
      if (this.stateTimer > 0) {
        this.stateTimer = Math.max(0, this.stateTimer - dt);
      }
    }

    this.render();
    this.texture.needsUpdate = true;
  }

  private finishSeries(won: boolean): void {
    this.screen = 'SERIES_OVER';
    this.victory = won;
    this.stateTimer = 0.85;
    if (won) {
      this.score += 1500 + this.lives * 500;
      if (this.score > this.best) {
        this.best = this.score;
        Store.set('arcadeBest', this.best);
      }
      playWgSound('youWon', { volume: 0.82 });
    } else {
      playWgSound('gameOver', { volume: 0.78 });
    }
    if (this.score > 0) {
      const durationMs = Math.max(2500, Math.round(performance.now() - this.seriesStartMs));
      eventBus.emit('run:finished', {
        gameMode: 'wild_gunman',
        score: this.score,
        durationMs,
        meta: {
          roundsCleared: won ? WG_TOTAL_ROUNDS : Math.max(0, this.round - 1),
          livesLeft: this.lives,
          won,
        },
      });
    }
  }

  private updateOutlaw(o: OutlawSlot, dt: number): void {
    if (o.state === 'walkLeft') {
      o.xPosition -= dt * WALK_SPEED;
      if (!o.hasSaidFire && o.xPosition <= o.xPosToStop) {
        o.xPosition = o.xPosToStop;
        o.state = 'stand';
        o.accumTime = 0;
      }
    } else if (o.state === 'walkRight') {
      o.xPosition += dt * WALK_SPEED;
      if (!o.hasSaidFire && o.xPosition >= o.xPosToStop) {
        o.xPosition = o.xPosToStop;
        o.state = 'stand';
        o.accumTime = 0;
      }
    } else if (o.state === 'stand') {
      o.accumTime += dt;
      if (o.accumTime >= o.timeStanding) {
        if (!this.anySaidFire) {
          stopWgSound('oneOutlawIntro');
          stopWgSound('twoOutlawsIntro');
          playWgSound('fire', { volume: 0.85 });
          this.anySaidFire = true;
          this.duelFireElapsed = 0;
        }
        o.hasSaidFire = true;
        o.state = 'unholster';
        o.accumTime = 0;
      }
    } else if (o.state === 'unholster') {
      o.accumTime += dt;
      if (o.accumTime >= o.timeToUnholster) {
        o.state = 'aim';
        o.accumTime = 0;
      }
    } else if (o.state === 'aim') {
      o.accumTime += dt;
      if (o.accumTime >= o.timeToShoot) {
        o.state = 'aimWin';
        o.hasShot = true;
        o.accumTime = 0;
        playWgSound('shoot', { volume: 0.72 });
      }
    } else if (o.state === 'aimWin') {
      o.accumTime += dt;
      if (o.accumTime >= TIME_LAUGHING) {
        o.accumTime = 0;
        o.state = o.startedOnLeft ? 'walkLeft' : 'walkRight';
      }
    } else if (o.state === 'fallen') {
      o.accumTime += dt;
      if (!o.hitFloorPlayed && o.accumTime >= 0.9) {
        o.hitFloorPlayed = true;
        playWgSound('guyHitFloor', { volume: 0.6 });
      }
    }
  }

  private render(): void {
    const g = this.ctx;
    const L = LORE_CONFIG.cafeArcade;
    const imgsReady = areWildGunmanImagesReady();

    g.fillStyle = '#000000';
    g.fillRect(0, 0, WG_WIDTH, WG_HEIGHT);

    // Classic NES Zapper black-and-white target flash frame
    if (this.zapperFlashT > 0) {
      g.fillStyle = '#000000';
      g.fillRect(0, 0, WG_WIDTH, WG_HEIGHT);
      for (let i = 0; i < 2; i++) {
        const o = this.outlaws[i];
        if (!o.active || o.state === 'fallen') continue;
        const left = ((o.xPosition - o.spec.xRadius) / WORLD_WIDTH) * WG_WIDTH;
        const top = ((o.yPosition - o.spec.height * 1.12) / WORLD_HEIGHT) * WG_HEIGHT;
        const w = ((o.spec.xRadius * 2) / WORLD_WIDTH) * WG_WIDTH;
        const h = ((o.spec.height * 1.12) / WORLD_HEIGHT) * WG_HEIGHT;
        g.fillStyle = '#ffffff';
        g.fillRect(left, top, w, h);
      }
      return;
    }

    if (this.screen === 'ATTRACT') {
      this.renderAttract(g, imgsReady, L);
    } else if (this.screen === 'SERIES_OVER') {
      this.renderSeriesOver(g, L);
    } else {
      this.renderDuelScene(g, imgsReady, L);
    }

    g.drawImage(this.crtOverlay, 0, 0);

    if (this.showSight) {
      this.renderSight(g, this.cursorX, this.cursorY);
    }
  }

  private renderAttract(
    g: CanvasRenderingContext2D,
    imgsReady: boolean,
    L: (typeof LORE_CONFIG)['cafeArcade']
  ): void {
    // Classic NES Wild Gunman black title screen with blue & green framing bars
    g.fillStyle = '#000000';
    g.fillRect(0, 0, WG_WIDTH, WG_HEIGHT);

    g.fillStyle = '#1d72b8';
    g.fillRect(28, 28, WG_WIDTH - 56, 6);
    g.fillStyle = '#2da84f';
    g.fillRect(28, WG_HEIGHT - 36, WG_WIDTH - 56, 6);

    if (imgsReady && this.bank.title.complete) {
      const tw = 370;
      const th = 180;
      g.drawImage(this.bank.title, (WG_WIDTH - tw) * 0.5, 50, tw, th);
    } else {
      g.textAlign = 'center';
      g.fillStyle = '#b97a49';
      g.font = '700 58px "HomesteadInline", "JetBrains Mono", monospace';
      g.fillText('WILD GUNMAN', WG_WIDTH * 0.5, 165);
    }

    // Mode select (GAME A / GAME B)
    g.textAlign = 'left';
    g.font = '800 24px "JetBrains Mono", monospace';
    const optX = 248;
    const yA = 274;
    const yB = 316;

    g.fillStyle = this.selectedMode === 'A' ? '#4ade80' : '#d6e4ff';
    g.fillText(this.selectedMode === 'A' ? `▶ ${L.crtGameA}` : `  ${L.crtGameA}`, optX, yA);

    g.fillStyle = this.selectedMode === 'B' ? '#4ade80' : '#d6e4ff';
    g.fillText(this.selectedMode === 'B' ? `▶ ${L.crtGameB}` : `  ${L.crtGameB}`, optX, yB);

    g.textAlign = 'center';
    g.fillStyle = '#60a5fa';
    g.font = '800 22px "JetBrains Mono", monospace';
    g.fillText(`${L.crtTopScore} - ${String(this.best).padStart(6, '0')}`, WG_WIDTH * 0.5, 370);

    if (Math.floor(this.clock * 2.2) % 2 === 0) {
      g.fillStyle = '#fde68a';
      g.font = '800 20px "JetBrains Mono", monospace';
      g.fillText(L.crtPressFire, WG_WIDTH * 0.5, 418);
    }
  }

  private renderDuelScene(
    g: CanvasRenderingContext2D,
    imgsReady: boolean,
    L: (typeof LORE_CONFIG)['cafeArcade']
  ): void {
    const useDarkSky = this.anySaidFire && this.outcome !== 'win';
    const bgImg = useDarkSky ? this.bank.backgroundDark : this.bank.background;
    if (imgsReady && bgImg.complete) {
      g.drawImage(bgImg, 0, 0, WG_WIDTH, WG_HEIGHT);
    } else {
      g.fillStyle = useDarkSky ? '#333b42' : '#d97706';
      g.fillRect(0, 0, WG_WIDTH, 260);
      g.fillStyle = '#92400e';
      g.fillRect(0, 260, WG_WIDTH, 220);
    }

    if (this.outcome === 'foul') {
      g.fillStyle = 'rgba(0, 20, 140, 0.36)';
      g.fillRect(0, 0, WG_WIDTH, WG_HEIGHT);
    } else if (this.outcome === 'lose' || this.outcome === 'ammo') {
      g.fillStyle = 'rgba(165, 15, 25, 0.38)';
      g.fillRect(0, 0, WG_WIDTH, WG_HEIGHT);
    }

    if (imgsReady) {
      for (let i = 0; i < 2; i++) {
        const o = this.outlaws[i];
        if (o.active) {
          this.drawOutlaw(g, o);
        }
      }
    }

    // Top NES Header Bar (28px safe bezel inset)
    g.fillStyle = 'rgba(0, 0, 0, 0.88)';
    g.fillRect(0, 0, WG_WIDTH, 48);
    g.textBaseline = 'middle';

    g.textAlign = 'left';
    g.fillStyle = '#ffffff';
    g.font = '800 18px "JetBrains Mono", monospace';
    g.fillText(`${L.crtScoreLabel} ${String(this.score).padStart(6, '0')}`, 28, 25);

    g.textAlign = 'center';
    g.fillStyle = '#7fe0ff';
    g.fillText(`${L.crtRoundLabel} ${this.round}/${WG_TOTAL_ROUNDS}`, WG_WIDTH * 0.5, 25);

    g.textAlign = 'right';
    g.fillStyle = '#fde68a';
    g.fillText(`TOP ${String(this.best).padStart(6, '0')}`, WG_WIDTH - 28, 25);

    // Bottom NES Info Bar (GUNMAN / YOU time + REWARD + BULLETS + LIVES)
    g.fillStyle = '#000000';
    g.fillRect(0, 416, WG_WIDTH, 64);
    g.strokeStyle = '#38bdf8';
    g.lineWidth = 2;
    g.beginPath();
    g.moveTo(0, 416);
    g.lineTo(WG_WIDTH, 416);
    g.stroke();

    g.textAlign = 'left';
    g.fillStyle = '#93c5fd';
    g.font = '800 15px "JetBrains Mono", monospace';
    g.fillText(`${L.crtGunmanLabel} ${this.gunmanTargetSec.toFixed(2)}`, 28, 438);
    g.fillStyle = '#4ade80';
    const youStr = this.lastReactionSec > 0 ? this.lastReactionSec.toFixed(2) : '--.--';
    g.fillText(`${L.crtYouLabel}    ${youStr}`, 28, 458);

    g.textAlign = 'center';
    g.fillStyle = '#fde68a';
    g.fillText(`${L.crtRewardLabel} $${String(this.lastReward).padStart(4, '0')}`, WG_WIDTH * 0.5, 448);

    g.textAlign = 'right';
    g.fillStyle = '#ffb547';
    let ammoStr = '';
    for (let i = 0; i < this.ammo; i++) ammoStr += '▮';
    g.fillText(ammoStr || 'EMPTY', WG_WIDTH - 125, 448);

    g.fillStyle = '#ff5d73';
    let lifeStr = '';
    for (let i = 0; i < WG_MAX_LIVES; i++) {
      lifeStr += i < this.lives ? '★' : '☆';
    }
    g.fillText(lifeStr, WG_WIDTH - 28, 448);
    g.textBaseline = 'alphabetic';

    // Center Overlays
    if (this.screen === 'READY') {
      g.fillStyle = 'rgba(0, 0, 0, 0.78)';
      g.fillRect(220, 155, 360, 108);
      g.strokeStyle = '#fde68a';
      g.lineWidth = 3;
      g.strokeRect(220, 155, 360, 108);
      g.textAlign = 'center';
      g.fillStyle = '#fde68a';
      g.font = '700 32px "Homestead", "JetBrains Mono", monospace';
      g.fillText(`${L.crtRoundLabel} ${this.round}`, WG_WIDTH * 0.5, 198);
      g.fillStyle = '#ffffff';
      g.font = '800 28px "JetBrains Mono", monospace';
      g.fillText(L.crtReady, WG_WIDTH * 0.5, 240);
    } else if (this.screen === 'ROUND_RESULT') {
      g.fillStyle = 'rgba(0, 0, 0, 0.78)';
      g.fillRect(180, 82, 440, 96);
      g.textAlign = 'center';
      let title = L.crtWin;
      let col = '#4ade80';
      if (this.outcome === 'lose') {
        title = L.crtLose;
        col = '#ff5d73';
      } else if (this.outcome === 'foul') {
        title = L.crtFoul;
        col = '#7fe0ff';
      } else if (this.outcome === 'ammo') {
        title = L.crtOutBullets;
        col = '#ffb547';
      }
      g.strokeStyle = col;
      g.lineWidth = 3;
      g.strokeRect(180, 82, 440, 96);
      g.fillStyle = col;
      g.font = '700 36px "Homestead", "JetBrains Mono", monospace';
      g.fillText(title, WG_WIDTH * 0.5, 126);

      if (this.outcome === 'win') {
        g.fillStyle = '#fde68a';
        g.font = '700 18px "JetBrains Mono", monospace';
        g.fillText(
          `${L.crtTimeLabel}: ${this.lastReactionSec.toFixed(2)}s  ·  +$${this.lastReward}`,
          WG_WIDTH * 0.5,
          160
        );
      }
    }
  }

  private drawOutlaw(g: CanvasRenderingContext2D, o: OutlawSlot): void {
    const sprites: OutlawSprites = this.bank.outlaws[o.spec.kind];
    let img = sprites.stand;
    let hatImg: HTMLImageElement | null = null;
    let slice = 0;
    let hatSlice = 0;

    if (o.state === 'walkLeft' || o.state === 'walkRight') {
      const cycle = Math.floor(Math.abs(o.xPosition) / DISTANCE_ALTERNATE_WALK);
      img = cycle % 2 === 0 ? sprites.walkA : sprites.walkB;
    } else if (o.state === 'stand') {
      img = sprites.stand;
    } else if (o.state === 'unholster') {
      img = sprites.unholster;
    } else if (o.state === 'aim') {
      img = sprites.aim;
    } else if (o.state === 'aimWin') {
      const laughCycle = Math.floor(o.accumTime / TIME_ALTERNATE_LAUGH);
      img = laughCycle % 2 === 0 ? sprites.aimWin : sprites.aimNotShine;
    } else if (o.state === 'fallen') {
      img = sprites.fall;
      slice = returnSliceBounded(o.accumTime, o.spec.sliceFallen, 0);
      hatImg = sprites.hat;
      hatSlice = returnSliceBounded(o.accumTime, o.spec.sliceFallen, -0.3);
    }

    if (!img.complete || img.naturalWidth === 0) return;

    const scale = 1.3;
    const drawW = Math.round(img.naturalWidth * scale);
    const drawH = Math.round(img.naturalHeight * scale);
    const xPx = Math.round((o.xPosition / WORLD_WIDTH) * WG_WIDTH);
    const yPx = Math.round(((o.yPosition - slice) / WORLD_HEIGHT) * WG_HEIGHT);
    const topLeftX = xPx - Math.round(drawW * 0.5);
    const topLeftY = yPx - drawH;

    g.drawImage(img, topLeftX, topLeftY, drawW, drawH);

    if (hatImg && hatImg.complete && hatImg.naturalWidth > 0) {
      const hw = Math.round(hatImg.naturalWidth * scale);
      const hh = Math.round(hatImg.naturalHeight * scale);
      const hatYPx = Math.round(((o.yPosition - hatSlice) / WORLD_HEIGHT) * WG_HEIGHT) - drawH;
      g.drawImage(hatImg, topLeftX + Math.round((drawW - hw) * 0.5), hatYPx - hh, hw, hh);
    }

    if (o.hasSaidFire && !o.hasShot && o.state !== 'fallen') {
      const bubble = o.startedOnLeft ? this.bank.fireLeft : this.bank.fireRight;
      if (bubble.complete && bubble.naturalWidth > 0) {
        const bw = bubble.naturalWidth;
        const bh = bubble.naturalHeight;
        const bx = o.startedOnLeft ? topLeftX - bw + 12 : topLeftX + drawW - 12;
        const by = topLeftY - bh + 8;
        g.drawImage(bubble, Math.max(20, Math.min(WG_WIDTH - bw - 20, bx)), Math.max(54, by), bw, bh);
      }
    }
  }

  private renderSeriesOver(
    g: CanvasRenderingContext2D,
    L: (typeof LORE_CONFIG)['cafeArcade']
  ): void {
    g.fillStyle = '#000000';
    g.fillRect(0, 0, WG_WIDTH, WG_HEIGHT);

    g.fillStyle = '#1d72b8';
    g.fillRect(28, 28, WG_WIDTH - 56, 6);
    g.fillStyle = '#2da84f';
    g.fillRect(28, WG_HEIGHT - 36, WG_WIDTH - 56, 6);

    g.textAlign = 'center';
    g.fillStyle = this.victory ? '#4ade80' : '#ff5d73';
    g.font = '700 48px "Homestead", "JetBrains Mono", monospace';
    g.fillText(this.victory ? L.crtVictoryTitle : L.crtGameOverTitle, WG_WIDTH * 0.5, 128);

    if (this.victory) {
      g.fillStyle = '#fde68a';
      g.font = '800 24px "JetBrains Mono", monospace';
      g.fillText(L.crtVictorySub, WG_WIDTH * 0.5, 168);
    }

    g.fillStyle = '#ffffff';
    g.font = '800 30px "JetBrains Mono", monospace';
    g.fillText(`${L.crtScoreLabel} ${String(this.score).padStart(6, '0')}`, WG_WIDTH * 0.5, 224);

    g.fillStyle = '#60a5fa';
    g.font = '800 22px "JetBrains Mono", monospace';
    g.fillText(`${L.crtTopScore} - ${String(this.best).padStart(6, '0')}`, WG_WIDTH * 0.5, 264);

    if (this.victory) {
      g.fillStyle = '#cbd5e1';
      g.font = '700 18px "JetBrains Mono", monospace';
      g.fillText(L.crtBabyToyQuote, WG_WIDTH * 0.5, 316);
    }

    if (this.stateTimer <= 0 && Math.floor(this.clock * 2.2) % 2 === 0) {
      g.fillStyle = '#fde68a';
      g.font = '800 21px "JetBrains Mono", monospace';
      g.fillText(L.crtPlayAgain, WG_WIDTH * 0.5, 396);
    }
  }

  private renderSight(g: CanvasRenderingContext2D, x: number, y: number): void {
    g.save();
    g.strokeStyle = 'rgba(0, 0, 0, 0.9)';
    g.lineWidth = 5;
    g.beginPath();
    g.arc(x, y, 16, 0, Math.PI * 2);
    g.moveTo(x - 24, y);
    g.lineTo(x - 8, y);
    g.moveTo(x + 8, y);
    g.lineTo(x + 24, y);
    g.moveTo(x, y - 24);
    g.lineTo(x, y - 8);
    g.moveTo(x, y + 8);
    g.lineTo(x, y + 24);
    g.stroke();

    g.strokeStyle = '#ff4d6d';
    g.lineWidth = 2.4;
    g.stroke();

    g.fillStyle = '#fde68a';
    g.fillRect(x - 2.5, y - 2.5, 5, 5);
    g.restore();
  }
}
