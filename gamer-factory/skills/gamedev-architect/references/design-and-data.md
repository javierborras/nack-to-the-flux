# Game Design, Data-Driven Balance & Persistence Reference

## 1. Vertical Slice First (Playable in 1 Loop)

Never build 10 levels or an inventory database before the 10-second **core loop** feels good. Build in strict vertical-slice gates:
1. **Movement & Camera Feel:** Player controls, collision response, and camera framing feel snappy on an empty testbed.
2. **Core Risk/Reward Mechanic:** Primary action + hazard + feedback (hit-stop, particles, SFX) works end-to-end.
3. **Full Loop:** `BOOT -> TITLE -> PLAYING -> GAME_OVER -> RETRY` resets every pool, timer, score, and entity cleanly without page reload.
4. **Content & Progression:** Expand enemies, waves, upgrades, and eras purely through typed data tables.

## 2. Data-Driven Balance Tables

Keep tuning parameters out of simulation branches. Centralize them in `src/config/balance.config.ts`:

```ts
export interface EnemyArchetype {
  readonly id: string;
  readonly hp: number;
  readonly speed: number;
  readonly radius: number;
  readonly scoreValue: number;
  readonly spawnWeight: number;
}

export const ENEMY_TABLE: Record<string, EnemyArchetype> = {
  scout: { id: 'scout', hp: 1, speed: 220, radius: 14, scoreValue: 100, spawnWeight: 60 },
  bruiser: { id: 'bruiser', hp: 4, speed: 120, radius: 22, scoreValue: 350, spawnWeight: 25 },
} as const;
```

- **Difficulty Pacing Curve:** Express spawn interval, projectile speed, and wave scaling as clamped analytical functions (e.g., `Math.max(minInterval, baseInterval * Math.pow(0.94, wave))`) rather than unbounded linear subtraction that hits zero or negative values.
- **Deterministic Randomness (Optional Seeded PRNG):** Use Mulberry32 when reproducible runs, procedural maps, or daily challenges are needed instead of `Math.random()`.

## 3. Strict Theme & Lore Decoupling (`lore.config.ts`)

Every player-facing string, title, badge, vehicle/character name, era palette, and intro caption belongs in `src/config/lore.config.ts` (see [lore.config.template.ts](../assets/lore.config.template.ts)).
- **Rule:** Simulation (`sim/`), models (`models/`), and renderers (`render/`) read typed fields from `LORE_CONFIG`—zero hardcoded narrative strings or brand references in engine code.

## 4. Versioned Save Persistence (`localStorage`)

Always namespace keys with `LORE_CONFIG.storagePrefix` and guard against corrupted JSON or private-browsing quota errors:

```ts
export interface SaveDataV1 {
  version: 1;
  highScore: number;
  muted: boolean;
  quality: 'alta' | 'media' | 'baja';
}

export function loadSave(prefix: string, fallback: SaveDataV1): SaveDataV1 {
  try {
    const raw = localStorage.getItem(`${prefix}:save`);
    if (!raw) return fallback;
    const parsed = JSON.parse(raw) as Partial<SaveDataV1>;
    if (parsed.version !== 1) return fallback;
    return { ...fallback, ...parsed };
  } catch {
    return fallback;
  }
}
```
