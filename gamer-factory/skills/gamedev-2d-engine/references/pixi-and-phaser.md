# PixiJS v8 & Phaser 3 Integration Reference

## 1. PixiJS v8 (Vite + TypeScript + Optional React)

### Async Init with StrictMode Abort Safety
PixiJS v8 requires `await app.init(...)`. Guard against component unmount before `init()` resolves:

```ts
import { Application } from 'pixi.js';

export async function mountPixiGame(
  container: HTMLElement,
  signal: AbortSignal
): Promise<Application | null> {
  const app = new Application();
  await app.init({
    resizeTo: container,
    antialias: true,
    backgroundAlpha: 0,
    resolution: Math.min(window.devicePixelRatio || 1, 2),
    autoDensity: true,
  });

  if (signal.aborted) {
    app.destroy(true, { children: true, texture: true });
    return null;
  }

  container.appendChild(app.canvas);
  app.canvas.style.touchAction = 'none';
  return app;
}
```

### PixiJS Performance & Cleanup Rules
- **Clamped Ticker:** Inside `app.ticker.add((ticker) => ...)`, clamp `const dt = Math.min(ticker.deltaMS / 1000, 0.05)`—never drive physics from raw `ticker.deltaTime`.
- **Pooling Sprites / ParticleContainer:** Pre-allocate `Sprite` instances in a pool and toggle `.visible = false` + `.renderable = false` instead of `addChild` / `removeChild` every shot. Use `ParticleContainer` (v8 static/dynamic properties) for thousands of sparks/raindrops.
- **Texture Atlas / `Assets.load`:** Preload spritesheets during `BOOT`/`PRELOAD`, then call `Assets.unload(...)` only when leaving a level if textures are no longer shared.
- **Destroy on Unmount:** Always call `app.destroy(true, { children: true, texture: true })`.

## 2. Phaser 3 (Vite + TypeScript + Optional React)

### Clean Scene Architecture & Scale Config
```ts
const config: Phaser.Types.Core.GameConfig = {
  type: Phaser.AUTO,
  parent: container,
  width: 1280,
  height: 720,
  backgroundColor: '#090d16',
  pixelArt: false, // Set true for crisp nearest-neighbor pixel games
  scale: {
    mode: Phaser.Scale.FIT, // or Phaser.Scale.RESIZE for full-viewport HUD layouts
    autoCenter: Phaser.Scale.CENTER_BOTH,
  },
  physics: {
    default: 'arcade',
    arcade: { gravity: { x: 0, y: 0 }, debug: false },
  },
  scene: [BootScene, PreloadScene, PlayScene, HudScene],
};
```

### Phaser <-> React Bridge Without State Churn
- Keep a typed `EventBus` (lightweight pub/sub or `Phaser.Events.EventEmitter`) outside React.
- Phaser scenes emit **discrete** events (`'hud:score'`, `'hud:hp'`, `'mode:changed'`) only when values change.
- React UI buttons dispatch commands into the active scene via `game.scene.getScene('PlayScene')` or `EventBus.emit('cmd:pause')`.
- **Strict Cleanup:** On React `useEffect` cleanup, remove `EventBus` listeners and call `game.destroy(true)`.

### Phaser Object Pooling
Use `this.physics.add.group({ classType: Bullet, maxSize: 128, runChildUpdate: false })` with `bullet.setActive(false).setVisible(false)` and `bullet.body.enable = false` on recycle.
