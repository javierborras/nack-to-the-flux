import { AudioFX } from '../audio/engine';
import { G, resetTrainBonusState } from '../core/state';
import { loco } from '../models/locomotive';
import { cosmos } from '../render/cosmos';
import { resetCosmicPalette } from '../render/palette';
import { flames, flares, fluxOrb, glow, jumpBursts, lightning, rifts, smoke, wakes } from '../render/vfx';
import { backdrop, setCosmicEnvironment, world } from '../render/world';
import { voyageWorld } from '../voyage/voyageWorld';
import { clearCollectibles } from './systems/CollectibleSystem';
import { clearHazards } from './systems/HazardSystem';
import { clearCarHist } from './systems/InterceptorSystem';

export function clearWorldFx(): void {
  glow.clear();
  flames.clear();
  smoke.clear();
  flares.clear();
  jumpBursts.clear();
  fluxOrb.hide();
  rifts.clear();
  lightning.clear();
  wakes.length = 0;
  clearCarHist();
  clearCollectibles();
  clearHazards();
  G.newspapers = 0;
  G.paradoxDelay = 0;
  resetTrainBonusState(G.trainBonus);
  // Voyage can be left without its exit button (era drawer, intro), so hide its world here too
  voyageWorld.hide();
  world.visible = true;
  backdrop.visible = true;
  setCosmicEnvironment(false);
  resetCosmicPalette();
  cosmos.stop();
  AudioFX.setBonusMusic(false);
  G.superBoiler.tier = 0;
  G.superBoiler.timeLeft = 0;
  G.superBoiler.duration = 0;
  loco.root.visible = false;
  loco.root.rotation.order = 'XYZ';
  loco.root.rotation.set(0, 0, 0);
  loco.setRailOpacity(0);
  loco.setBoilerTier(0);
  loco.setCosmicContrast(false);
  G.popups.length = 0;
  G.lock.target = null;
  G.lock.p = 0;
}
