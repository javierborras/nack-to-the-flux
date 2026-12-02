# Procedural SFX Recipes & Continuous Engine DSP Reference

## 1. Pre-Allocated Noise Buffer & One-Shot SFX Recipes

Generate one reusable white-noise `AudioBuffer` (e.g. `2.0 s`) at init so explosions, impacts, and wind never allocate random buffers during gameplay:

```ts
export function createNoiseBuffer(ctx: AudioContext, seconds = 2): AudioBuffer {
  const len = Math.floor(ctx.sampleRate * seconds);
  const buf = ctx.createBuffer(1, len, ctx.sampleRate);
  const data = buf.getChannelData(0);
  for (let i = 0; i < len; i++) data[i] = Math.random() * 2 - 1;
  return buf;
}
```

### Standard Arcade SFX Patterns
- **Laser / Shoot:** `OscillatorNode` (`sawtooth` or `square`), frequency `920 Hz -> 160 Hz` via `exponentialRampToValueAtTime` over `0.11 s`, gain `0.18 -> 0.0001`.
- **Explosion / Heavy Impact:** `AudioBufferSourceNode` (noise buffer) -> `BiquadFilterNode` (`lowpass`, `1400 Hz -> 120 Hz` exponential sweep over `0.38 s`) + low `sine` sub-thump (`110 Hz -> 35 Hz`), routed to `comp` + `reverbSend`.
- **Pickup / Combo Arpeggio:** 2–3 short `triangle` or `sine` notes (`523 Hz`, `659 Hz`, `784 Hz` scaled by combo pitch `Math.min(1.8, 1 + combo * 0.06)`), `0.06 s` spacing.
- **UI Hover / Click:** Short filtered `sine` blip (`660 Hz -> 880 Hz`, `0.035 s`, gain `0.08`).

> **Important:** `exponentialRampToValueAtTime` throws if target value is `<= 0`. Always ramp down to `0.0001` before calling `stop(t + 0.01)`.

## 2. Continuous Multi-Layer Vehicle & Ambience DSP

Modulate persistent oscillators every frame using `setTargetAtTime(val, now, timeConstant)` (`0.03`–`0.05 s`) to avoid zipper noise:

| Layer | Nodes | Modulation Formula |
| --- | --- | --- |
| **Engine Core** | `sawtooth (f)` + `square (0.5f)` + `sawtooth (2.01f)` -> `lowpass` | `f = (rpm / 20) * pitchScale`; `lp = 260 + load * 1500 + rpm * 0.18` |
| **Intake Noise** | Looping white noise -> `bandpass (900 Hz, Q 1.8)` | `gain = 0.15 + load * 0.35` |
| **Energy / Flux Hum** | `sine` + `sine` LFO tremolo | `freq = (260 + (speed / maxSpeed)^1.5 * 1350) * pitchScale` |
| **Wind Rush** | Looping noise -> `bandpass` | `freq = 500 + (speed / maxSpeed) * 1600`; `gain = (speed / maxSpeed)^2 * 0.07` |
| **Rain / Ambience** | High/low-passed noise + low city drone | Rain gain driven by active era/weather intensity |

### Stereo Panning & Slow-Mo Pitch Scaling
- **3D/2D Stereo Panning:** Project target X to normalized screen coordinate `nx in [-1, 1]` and route one-shot SFX through `StereoPannerNode` with `pan = clamp(nx * 0.8, -0.85, 0.85)`.
- **Slow-Motion Pitch Drop:** Scale continuous oscillator frequencies by `pitchScale = 0.72 + 0.28 * timeScale` so slow-mo (`timeScale = 0.35..0.4`) smoothly bends engine and flux pitch downward.
