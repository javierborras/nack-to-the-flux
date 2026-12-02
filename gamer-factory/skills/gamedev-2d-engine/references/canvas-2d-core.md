# HTML5 Canvas 2D Core, Pixel Art & 2D Camera Reference

## 1. DPR-Aware Canvas Sizing & Reset

Never rely on CSS width/height alone (causes blurry scaling) or unbounded `devicePixelRatio` (kills fill-rate on 3x mobile/4K displays):

```ts
export function resizeCanvas2D(
  canvas: HTMLCanvasElement,
  ctx: CanvasRenderingContext2D,
  cssWidth: number,
  cssHeight: number,
  pixelArt = false
): number {
  const dpr = Math.min(window.devicePixelRatio || 1, 2);
  canvas.width = Math.max(1, Math.floor(cssWidth * dpr));
  canvas.height = Math.max(1, Math.floor(cssHeight * dpr));
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  if (pixelArt) ctx.imageSmoothingEnabled = false;
  return dpr;
}
```

## 2. Crisp Pixel-Art Virtual Framebuffer

For pixel-art games (e.g. `320x180` or `480x270`), render everything to an offscreen low-res canvas and blit once onto the main canvas using integer scaling or crisp nearest-neighbor:

```ts
// Offscreen virtual buffer (e.g., 320x180)
const vCanvas = document.createElement('canvas');
vCanvas.width = 320;
vCanvas.height = 180;
const vCtx = vCanvas.getContext('2d', { alpha: false })!;
vCtx.imageSmoothingEnabled = false;

// Blit to main canvas centered with integer scale (or aspect-fit)
const scale = Math.max(1, Math.floor(Math.min(viewW / 320, viewH / 180)));
const drawW = 320 * scale;
const drawH = 180 * scale;
const offsetX = Math.floor((viewW - drawW) * 0.5);
const offsetY = Math.floor((viewH - drawH) * 0.5);

mainCtx.imageSmoothingEnabled = false;
mainCtx.fillStyle = '#07090e';
mainCtx.fillRect(0, 0, viewW, viewH);
mainCtx.drawImage(vCanvas, offsetX, offsetY, drawW, drawH);
```

- Always snap camera coordinates with `Math.round(cam.x)` before drawing pixel-art tiles to avoid 1px seam shimmering.

## 3. 2D Camera Controller (Follow, Deadzone, Bounds, Zoom & Trauma)

Keep a dedicated `Camera2D` updated with `realDt` so screen shake and look-ahead remain smooth even during hit-stop:

```ts
export class Camera2D {
  x = 0; y = 0; zoom = 1; trauma = 0;

  update(
    targetX: number,
    targetY: number,
    lookAheadX: number,
    lookAheadY: number,
    worldW: number,
    worldH: number,
    viewW: number,
    viewH: number,
    realDt: number
  ): void {
    const k = 1 - Math.exp(-8 * realDt);
    const desiredX = targetX + lookAheadX;
    const desiredY = targetY + lookAheadY;
    this.x += (desiredX - this.x) * k;
    this.y += (desiredY - this.y) * k;

    const halfW = (viewW * 0.5) / this.zoom;
    const halfH = (viewH * 0.5) / this.zoom;
    this.x = Math.max(halfW, Math.min(Math.max(halfW, worldW - halfW), this.x));
    this.y = Math.max(halfH, Math.min(Math.max(halfH, worldH - halfH), this.y));
    this.trauma = Math.max(0, this.trauma - realDt * 1.8);
  }

  beginWorld(ctx: CanvasRenderingContext2D, viewW: number, viewH: number, time: number, reduceMotion: boolean): void {
    const shakeMag = this.trauma * this.trauma * (reduceMotion ? 3 : 14);
    const sx = Math.sin(time * 47.3) * shakeMag;
    const sy = Math.cos(time * 53.1) * shakeMag;

    ctx.save();
    ctx.translate(viewW * 0.5 + sx, viewH * 0.5 + sy);
    ctx.scale(this.zoom, this.zoom);
    ctx.translate(-this.x, -this.y);
  }

  endWorld(ctx: CanvasRenderingContext2D): void {
    ctx.restore();
  }
}
```

## 4. Layered Render Pipeline & State Discipline

- Order passes strictly: `Background / Parallax -> World Tiles -> Shadows -> Entities (Y-sorted if top-down) -> Projectiles & Additive VFX -> World Lighting Overlay -> Screen-space Post FX`.
- Never leave `ctx.globalAlpha`, `ctx.globalCompositeOperation`, or `ctx.shadowBlur` dirty across passes—wrap local overrides in `ctx.save()` / `ctx.restore()`, or reset explicitly.
- **Avoid `ctx.shadowBlur` inside hot entity loops:** `shadowBlur` is CPU-expensive on Canvas 2D; pre-bake glow sprites onto an `OffscreenCanvas` once at boot instead.
