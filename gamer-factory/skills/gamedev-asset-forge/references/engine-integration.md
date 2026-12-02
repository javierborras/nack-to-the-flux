# Engine Integration Patterns (Stage 4)

## 1. Standard Asset Directory & Relative Path Rule

Place processed assets inside `public/assets/` so Vite copies them verbatim and relative `./assets/...` URLs work on `itch.io`, GitHub Pages, and local servers:

```text
public/assets/
├── characters/   # hero.png, hero-flash.png, hero.atlas.json, hero-portrait.png
├── items/        # pickup-cell.png, shield.png
├── environments/ # sky-far.png, city-mid.png, ground-tile.png
└── ui/           # avatar-hud.png, badge.png
```

Never hardcode `/assets/...` (root-absolute); always use `./assets/...`.

---

## 2. Canvas 2D (`resolveSprite2D` + Atlas + Hit-Flash)

```ts
export interface AtlasFrame {
  frame: { x: number; y: number; w: number; h: number };
}

export function drawAtlasFrame(
  ctx: CanvasRenderingContext2D,
  img: CanvasImageSource,
  frame: AtlasFrame['frame'],
  dx: number,
  dy: number,
  dw: number,
  dh: number,
  pixelArt = true
): void {
  if (pixelArt) ctx.imageSmoothingEnabled = false;
  ctx.drawImage(img, frame.x, frame.y, frame.w, frame.h, dx, dy, dw, dh);
}
```
- Swap `img` with `<name>-flash.png` (generated via `process-game-asset.ps1 -GenerateFlash`) for `60–90 ms` on damage instead of per-frame canvas compositing.

---

## 3. PixiJS v8

```ts
import { Assets, AnimatedSprite, TextureStyle } from 'pixi.js';

// Set before loading pixel-art spritesheets
TextureStyle.defaultOptions.scaleMode = 'nearest';

const sheet = await Assets.load('./assets/characters/hero.atlas.json');
const anim = new AnimatedSprite(Object.values(sheet.textures));
anim.animationSpeed = 0.15;
anim.play();
```

---

## 4. Phaser 3

```ts
// Inside PreloadScene.preload():
this.load.atlas(
  'hero',
  './assets/characters/hero.png',
  './assets/characters/hero.atlas.json'
);
```

---

## 5. Three.js / React Three Fiber (`THREE.TextureLoader` & Procedural Turnarounds)

```ts
const texLoader = new THREE.TextureLoader();

// Crisp 2.5D billboard sprite / pixel decal in 3D space
const spriteTex = texLoader.load('./assets/characters/hero.png');
spriteTex.colorSpace = THREE.SRGBColorSpace;
spriteTex.magFilter = THREE.NearestFilter;
spriteTex.minFilter = THREE.NearestFilter;
spriteTex.generateMipmaps = false;

// Seamless tiled floor/wall albedo texture
const floorTex = texLoader.load('./assets/environments/asphalt-tile.png');
floorTex.colorSpace = THREE.SRGBColorSpace;
floorTex.wrapS = THREE.RepeatWrapping;
floorTex.wrapT = THREE.RepeatWrapping;
floorTex.repeat.set(8, 8);
```
- **Procedural 3D Workflow:** When a project uses procedural `src/models/` builders (like `AssetRegistry`), read the generated orthographic turnaround sheet with `read_file`, translate proportions into `ExtrudeGeometry` / `RoundedBoxGeometry` / `LatheGeometry` parts, and optionally keep `glbUrl: './models/<id>.glb'` as the override slot.

---

## 6. React / Vanilla HUD Portraits

```tsx
// Inside a pointer-events-none HUD container
<img
  src="./assets/ui/hero-avatar.png"
  alt={LORE_CONFIG.heroTitleMain}
  className="h-14 w-14 rounded-full border border-cyan-400/50 object-cover [image-rendering:pixelated]"
/>
```
- Register character/item display names, descriptions, and asset IDs inside `src/config/lore.config.ts`—never hardcode strings in renderers or React HUD components.
