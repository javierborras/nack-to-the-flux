# Procedural Music Sequencer & Tactile Game Feel ("Juice") Reference

## 1. Web Audio Lookahead Step Sequencer (Sample-Accurate Timing)

Never drive musical beats with `setInterval` calling `playNote()` directly—JS timers jitter by `10–50 ms` and cause audible groove drift. Use a `25 ms` scheduler polling ahead by `100 ms` against `ctx.currentTime`:

```ts
export class StepSequencer {
  private nextNoteTime = 0;
  private step = 0;
  private timerId: number | null = null;
  private readonly lookaheadSec = 0.1;

  constructor(
    private readonly ctx: AudioContext,
    private readonly bpm: number,
    private readonly onStep: (stepIndex: number, audioTime: number) => void
  ) {}

  start(): void {
    if (this.timerId !== null) return;
    this.nextNoteTime = this.ctx.currentTime + 0.05;
    this.timerId = window.setInterval(() => this.schedule(), 25);
  }

  private schedule(): void {
    const secPer16th = 60 / this.bpm / 4;
    while (this.nextNoteTime < this.ctx.currentTime + this.lookaheadSec) {
      this.onStep(this.step, this.nextNoteTime);
      this.nextNoteTime += secPer16th;
      this.step = (this.step + 1) & 15;
    }
  }

  stop(): void {
    if (this.timerId !== null) {
      clearInterval(this.timerId);
      this.timerId = null;
    }
  }
}
```

- **Dynamic Intensity Layers:** Gate bassline, hi-hat groove, and lead synth inside `onStep` using `intensity` (`0 = menu/calm`, `1 = active`, `2 = boss/overdrive`) for adaptive music with zero crossfade audio glitches.

## 2. Hit-Stop, Trauma Shake & Knockback

- **Hit-Stop (`30–70 ms`):** On critical impacts or captures, set `state.hitStop = 0.05`. Multiply `simDt` by `0.04` while `hitStop > 0`, keeping `realDt` camera shake and particle flashes running so the frame punches rather than stalling.
- **Squared Trauma Screen Shake:** Accumulate `state.trauma = Math.min(1, state.trauma + amount)` and compute displacement from `trauma * trauma` modulated by smooth deterministic trig/noise:
  - Position offset (2D `px` or 3D world units) + slight camera roll (`<= 0.035 rad`).
  - Decay linearly on `realDt`: `state.trauma = Math.max(0, state.trauma - realDt * 1.6)`.
- **Directional Knockback & Recoil:** Apply an instantaneous velocity impulse opposite the hit normal damped exponentially, paired with a `60 ms` white hit-flash sprite/emissive pulse.
- **`prefers-reduced-motion` Compliance:** Query `window.matchMedia('(prefers-reduced-motion: reduce)').matches` and scale screen shake (`0.25x`) and full-screen flash alpha (`0.4x`).
