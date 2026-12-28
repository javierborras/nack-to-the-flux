import { ERAS, G, MODE } from './state';
import { car } from '../sim/drivetrain';
import { rifts } from '../render/vfx';
import { getVoyageTelemetry } from '../voyage/voyageController';
import { getOnlineTelemetrySnapshot } from '../online/onlineController';

declare global {
  interface Window {
    render_game_to_text?: () => string;
  }
}

const MAX_ERRORS = 32;
const runtimeErrors: string[] = [];
let installed = false;

function pushRuntimeError(msg: string): void {
  if (runtimeErrors.length >= MAX_ERRORS) runtimeErrors.shift();
  runtimeErrors.push(msg);
}

function safeNum(v: number, decimals = 2): number {
  if (!Number.isFinite(v)) return 0;
  const f = 10 ** decimals;
  return Math.round(v * f) / f;
}

/**
 * Registers error listeners and `window.render_game_to_text()` for deterministic QA telemetry.
 * Zero-GC during gameplay: only serializes when explicitly invoked on demand.
 */
export function installTelemetry(canvas: HTMLCanvasElement): void {
  if (!installed) {
    installed = true;
    window.addEventListener('error', (ev) => {
      pushRuntimeError(ev.message || 'Unhandled script error');
    });
    window.addEventListener('unhandledrejection', (ev) => {
      const reason = ev.reason instanceof Error ? ev.reason.message : String(ev.reason ?? 'Unhandled rejection');
      pushRuntimeError(reason);
    });
    canvas.addEventListener('webglcontextlost', () => {
      pushRuntimeError('webglcontextlost');
    });
  }

  window.render_game_to_text = () => {
    const normalizedState =
      G.mode === MODE.TITLE ? 'MENU' : G.mode === MODE.OVER ? 'GAME_OVER' : G.mode;

    let activeRifts = 0;
    for (let i = 0; i < rifts.list.length; i++) {
      if (rifts.list[i].alive) activeRifts++;
    }

    return JSON.stringify({
      state: normalizedState,
      rawMode: G.mode,
      player: {
        x: safeNum(G.ret.x, 1),
        y: safeNum(G.ret.y, 1),
        lives: G.lives,
        maxLives: G.maxLives,
        combo: G.combo,
        inputMode: G.inputMode,
        effects: {
          slowMo: safeNum(G.slowMo, 2),
          fluxMagnet: safeNum(G.fluxMagnet, 2),
          chronalShield: safeNum(G.chronalShield, 2),
          scoreBoost: safeNum(G.scoreBoost, 2),
          gravityPull: safeNum(G.gravityPull, 2),
          interference: safeNum(G.interference, 2),
          inversion: safeNum(G.inversion, 2),
          paradoxDelay: safeNum(G.paradoxDelay, 2),
        },
      },
      entities: {
        car: {
          active: car.active,
          phase: car.phase,
          mph: safeNum(car.mph, 1),
          gear: car.gear,
          x: safeNum(car.pos.x, 2),
          y: safeNum(car.pos.y, 2),
          z: safeNum(car.pos.z, 2),
        },
        counts: {
          powerups: G.powerups.length,
          newspapers: G.newspaperEntities.length,
          drones: G.drones.length,
          inverters: G.inverters.length,
          almanacs: G.almanacs.length,
          vortexes: G.vortexes.length,
          surges: G.surges.length,
          rifts: activeRifts,
        },
        trainBonus: {
          active: G.trainBonus.active,
          phase: G.trainBonus.phase,
          timeLeft: safeNum(G.trainBonus.timeLeft, 2),
        },
        voyage: getVoyageTelemetry(),
      },
      score: {
        current: G.score,
        best: G.best,
        catches: G.catches,
        era: ERAS[G.era]?.id ?? '',
        stab: safeNum(G.stab, 2),
      },
      pilot: getOnlineTelemetrySnapshot(),
      errors: runtimeErrors.slice(),
    });
  };
}
