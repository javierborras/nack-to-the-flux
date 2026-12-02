# Procedural 2D Art, Sprite Caching & 2D VFX Reference

## 1. Zero-Asset Sprite Baking (`OffscreenCanvas` / `HTMLCanvasElement`)

Never depend on external hotlinked URLs or trigger `ctx.shadowBlur` / complex gradients inside the 60 FPS loop. Bake procedural sprites, glow halos, tiles, and UI badges once at startup into cached offscreen canvases:

```ts
export function bakeGlowSprite(size: number, innerColor: string, outerColor: string): HTMLCanvasElement {
  const c = document.createElement('canvas');
  c.width = size;
  c.height = size;
  const g = c.getContext('2d')!;
  const half = size * 0.5;
  const grad = g.createRadialGradient(half, half, 1, half, half, half);
  grad.addColorStop(0, innerColor);
  grad.addColorStop(0.35, outerColor);
  grad.addColorStop(1, 'rgba(0,0,0,0)');
  g.fillStyle = grad;
  g.fillRect(0, 0, size, size);
  return c;
}
```

### Pixel-Art Matrix Sprite Baker
Define palette-indexed ASCII grids in data files and bake them into crisp scaled canvases (plus a white-silhouette hit-flash variant at load time!):

```ts
export function bakePixelSprite(
  rows: readonly string[],
  palette: Record<string, string>,
  pixelScale = 2
): { normal: HTMLCanvasElement; flash: HTMLCanvasElement } {
  const h = rows.length;
  const w = rows[0]?.length ?? 0;
  const normal = document.createElement('canvas');
  const flash = document.createElement('canvas');
  normal.width = flash.width = w * pixelScale;
  normal.height = flash.height = h * pixelScale;
  const ng = normal.getContext('2d')!;
  const fg = flash.getContext('2d')!;

  for (let y = 0; y < h; y++) {
    const row = rows[y];
    for (let x = 0; x < w; x++) {
      const ch = row[x];
      const color = palette[ch];
      if (!color) continue;
      ng.fillStyle = color;
      ng.fillRect(x * pixelScale, y * pixelScale, pixelScale, pixelScale);
      fg.fillStyle = '#ffffff';
      fg.fillRect(x * pixelScale, y * pixelScale, pixelScale, pixelScale);
    }
  }
  return { normal, flash };
}
```

## 2. Hybrid `AssetRegistry2D` Pattern (Optional Art Overrides)

Always render playable procedural sprites immediately on boot, while allowing optional `/public/sprites/*.png` drop-ins:

```ts
export async function resolveSprite2D(
  procedural: () => HTMLCanvasElement,
  url?: string
): Promise<CanvasImageSource> {
  if (!url) return procedural();
  try {
    const img = new Image();
    img.src = url;
    await img.decode();
    return img;
  } catch {
    return procedural();
  }
}
```

## 3. High-Impact 2D VFX (Zero-GC Pooled)

- **Hit-Flash:** Draw the pre-baked white silhouette sprite for `60–90 ms` when an enemy takes damage (avoids expensive per-frame `globalCompositeOperation = 'source-atop'` temporary buffers).
- **Squash & Stretch:** Maintain `scaleX` / `scaleY` springing back to `1.0` via `damp(..., 18, realDt)` on jump (`0.78, 1.28`) and landing (`1.26, 0.76`), preserving volume (`scaleX * scaleY ≈ 1`).
- **Pooled Particle Emitter:** Pre-allocate a flat `Particle[512]` pool with `{ x, y, vx, vy, life, maxLife, size, r, g, b, additive }`. Draw additive sparks in one batch with `ctx.globalCompositeOperation = 'lighter'` and reset to `'source-over'`.
- **Ghost / Dash Trails:** Ring buffer of `6–8` recent `(x, y, alpha)` snapshots drawn behind the player during dashes without allocating arrays.
