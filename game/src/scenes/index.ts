import { sceneManager } from '../engine/SceneManager';
import { arcadeScene } from './ArcadeScene';
import { createBootScene } from './BootScene';
import { gameOverScene } from './GameOverScene';
import { introScene } from './IntroScene';
import { pausedScene } from './PausedScene';
import { playingScene } from './PlayingScene';
import { showcaseScene } from './ShowcaseScene';
import { titleScene } from './TitleScene';
import { voyageScene } from './VoyageScene';

/** Registers all game scenes with the engine SceneManager. */
export function registerAllScenes(beginFromBoot: () => void): void {
  sceneManager.register(createBootScene(beginFromBoot));
  sceneManager.register(introScene);
  sceneManager.register(titleScene);
  sceneManager.register(playingScene);
  sceneManager.register(pausedScene);
  sceneManager.register(gameOverScene);
  sceneManager.register(showcaseScene);
  sceneManager.register(arcadeScene);
  sceneManager.register(voyageScene);
}
