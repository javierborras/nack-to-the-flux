import { eventBus } from '../core/eventBus';
import { MODE, type GameMode } from '../core/state';
import { $, byId } from './dom';

function applyModeView(m: GameMode, canvasEl: HTMLCanvasElement): void {
  document.body.classList.toggle('cine', m === MODE.INTRO);
  document.body.classList.toggle('showcase', m === MODE.SHOWCASE);
  document.body.classList.toggle('arcade', m === MODE.ARCADE);
  document.body.classList.toggle('voyage', m === MODE.VOYAGE);
  $('intro').classList.toggle('hidden', m !== MODE.INTRO);
  $('hud').classList.toggle('dim', !(m === MODE.PLAYING || m === MODE.PAUSED));
  $('jumpMeter').classList.toggle('dim', !(m === MODE.PLAYING || m === MODE.PAUSED));
  const pm = byId('paperMeter');
  if (pm) pm.classList.toggle('dim', !(m === MODE.PLAYING || m === MODE.PAUSED));
  $('menu').classList.toggle('hidden', !(m === MODE.TITLE || m === MODE.OVER));
  $('pause').classList.toggle('hidden', m !== MODE.PAUSED);
  const sb = byId('showcaseBar');
  if (sb) sb.classList.toggle('hidden', m !== MODE.SHOWCASE);
  const ah = byId('arcadeHud');
  if (ah) ah.classList.toggle('hidden', m !== MODE.ARCADE);
  const vh = byId('voyageHud');
  if (vh) vh.classList.toggle('hidden', m !== MODE.VOYAGE);
  canvasEl.style.cursor = m === MODE.PLAYING ? 'none' : m === MODE.SHOWCASE ? 'grab' : 'default';
  if (m !== MODE.PLAYING && m !== MODE.PAUSED) $('hint').classList.add('dim');
}

/** Subscribes UI mode visibility updates to the core mode:changed event. */
export function initModeView(canvasEl: HTMLCanvasElement): void {
  eventBus.on('mode:changed', ({ next }) => {
    applyModeView(next, canvasEl);
  });
}
