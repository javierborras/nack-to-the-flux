import { LORE_CONFIG } from '../config/lore.config';
import { PARAMS } from '../core/params';
import { G } from '../core/state';
import { renderer, viewport } from '../render/renderer';
import { glow, smoke, wakes } from '../render/vfx';
import { car } from '../sim/drivetrain';
import { $ } from './dom';

/** Updates the F3 debug telemetry panel. */
export function updateDebugOverlay(fps: number, dt: number): void {
  if (!G.debug) return;
  const info = renderer.info.render;
  const D = LORE_CONFIG.debugLabels;
  const lockLabel = G.lock.target
    ? typeof G.lock.target === 'string'
      ? G.lock.target
      : G.lock.target.type
    : D.none;
  $('dbg').textContent =
    `${D.header}\n` +
    `${D.fps} ${Math.round(fps)}  ${D.dt} ${(dt * 1000).toFixed(1)} ms  ${D.dpr} ${viewport.DPR.toFixed(2)}\n` +
    `${D.mode} ${G.mode}  ${D.quality} ${PARAMS.quality}  ${D.trauma} ${G.trauma.toFixed(2)}\n` +
    `${D.draw} ${info.calls}  ${D.tris} ${(info.triangles / 1000).toFixed(1)}k\n` +
    `${D.particles} ${glow.n}/${glow.max}  ${D.smoke} ${smoke.n}  ${D.wakes} ${wakes.length}\n` +
    `${D.vehicle} ${car.phase}  ${car.mph.toFixed(1)} ${LORE_CONFIG.hudLabels.speedUnit}  ${LORE_CONFIG.overlayLabels.gearPrefix}${car.gear}  ${Math.round(car.rpm)} ${LORE_CONFIG.hudLabels.rpm}\n` +
    `${D.lock} ${lockLabel} ${(G.lock.p * 100).toFixed(0)}%`;
}
