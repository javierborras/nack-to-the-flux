# 2D Collisions, Spatial Hash & Platformer Feel Reference

## 1. Fast Exact Primitives (Zero Allocations)

### Circle-Circle (No `Math.sqrt` Unless Resolving Overlap)
```ts
export function circlesOverlap(ax: number, ay: number, ar: number, bx: number, by: number, br: number): boolean {
  const dx = bx - ax;
  const dy = by - ay;
  const rSum = ar + br;
  return dx * dx + dy * dy <= rSum * rSum;
}
```

### AABB Overlap & Minimum Translation Vector (MTV)
```ts
export function resolveAabbOverlap(
  ax: number, ay: number, ahw: number, ahh: number,
  bx: number, by: number, bhw: number, bhh: number,
  out: { nx: number; ny: number; pen: number }
): boolean {
  const dx = ax - bx;
  const px = ahw + bhw - Math.abs(dx);
  if (px <= 0) return false;

  const dy = ay - by;
  const py = ahh + bhh - Math.abs(dy);
  if (py <= 0) return false;

  if (px < py) {
    out.nx = dx < 0 ? -1 : 1;
    out.ny = 0;
    out.pen = px;
  } else {
    out.nx = 0;
    out.ny = dy < 0 ? -1 : 1;
    out.pen = py;
  }
  return true;
}
```

### Swept Segment vs. Circle (Anti-Tunneling for Fast Projectiles)
```ts
export function distSqPointToSegment(px: number, py: number, x1: number, y1: number, x2: number, y2: number): number {
  const dx = x2 - x1;
  const dy = y2 - y1;
  const lenSq = dx * dx + dy * dy;
  if (lenSq === 0) return (px - x1) * (px - x1) + (py - y1) * (py - y1);
  const t = Math.max(0, Math.min(1, ((px - x1) * dx + (py - y1) * dy) / lenSq));
  const cx = x1 + t * dx;
  const cy = y1 + t * dy;
  return (px - cx) * (px - cx) + (py - cy) * (py - cy);
}
```

## 2. Uniform Spatial Hash Grid (Broadphase)

For bullet-hell, vampire-survivors, or crowd scenes (> 60 colliders), bin entities by cell size `cellSize >= 2 * maxEntityRadius` into pre-allocated buckets cleared each tick (`bucket.length = 0`, never `new Array()`):

```ts
export class SpatialHash2D {
  private buckets = new Map<number, number[]>();
  private pool: number[][] = [];
  private activeKeys: number[] = [];

  constructor(private readonly cellSize: number) {}

  private hash(cx: number, cy: number): number {
    // Pack signed 16-bit grid coords into one integer key (zero string alloc!)
    return ((cx & 0xffff) << 16) | (cy & 0xffff);
  }

  clear(): void {
    for (let i = 0; i < this.activeKeys.length; i++) {
      const arr = this.buckets.get(this.activeKeys[i]);
      if (arr) {
        arr.length = 0;
        this.pool.push(arr);
      }
      this.buckets.delete(this.activeKeys[i]);
    }
    this.activeKeys.length = 0;
  }

  insert(id: number, x: number, y: number): void {
    const key = this.hash(Math.floor(x / this.cellSize), Math.floor(y / this.cellSize));
    let arr = this.buckets.get(key);
    if (!arr) {
      arr = this.pool.pop() ?? [];
      this.buckets.set(key, arr);
      this.activeKeys.push(key);
    }
    arr.push(id);
  }

  queryInto(x: number, y: number, radius: number, outIds: number[]): void {
    outIds.length = 0;
    const minCx = Math.floor((x - radius) / this.cellSize);
    const maxCx = Math.floor((x + radius) / this.cellSize);
    const minCy = Math.floor((y - radius) / this.cellSize);
    const maxCy = Math.floor((y + radius) / this.cellSize);
    for (let cy = minCy; cy <= maxCy; cy++) {
      for (let cx = minCx; cx <= maxCx; cx++) {
        const arr = this.buckets.get(this.hash(cx, cy));
        if (!arr) continue;
        for (let i = 0; i < arr.length; i++) outIds.push(arr[i]);
      }
    }
  }
}
```

## 3. Platformer & Action Game-Feel Invariants

- **Fixed Step Required:** Always run platformer gravity, jump velocity, and tile resolution inside `FIXED_DT = 1/60`.
- **Separate Axis Resolution:** Move X -> resolve tile collisions on X -> move Y -> resolve tile collisions on Y (prevents corner snagging on seams).
- **Coyote Time (`0.09`–`0.12 s`):** Reset `coyoteTimer = COYOTE_TIME` while grounded; allow jumping while `coyoteTimer > 0`.
- **Jump / Action Buffer (`0.10`–`0.15 s`):** Set `jumpBufferTimer = JUMP_BUFFER` on press; trigger jump automatically the moment grounded/coyote conditions become true, then clear both timers.
- **Variable Jump Height & Apex Hang:** On jump button release while `vy < 0`, multiply `vy *= 0.48`. Apply `0.55x` gravity when `Math.abs(vy) < apexThreshold` for crisp hang time, and `1.45x` gravity while falling (`vy > 0`) for snappy landings.
