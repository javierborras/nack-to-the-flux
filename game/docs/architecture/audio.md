# Procedural Web Audio DSP Architecture

All audio is synthesized at runtime via the Web Audio API in `src/audio/engine.ts` (`AudioFX`), with zero external sound files.

## 1. Gesture Unlock & Master Bus

Browsers block `AudioContext` playback until a user gesture occurs:
- `AudioFX.init()` creates the `AudioContext` on the boot button click (`beginFromBoot()`), `pointerdown`, menu click, or keyboard start, and resumes it if `suspended`.
- Master routing:
  - `DynamicsCompressorNode`: `threshold = -16`, `knee = 20`, `ratio = 5`, `attack = 0.004`, `release = 0.2`.
  - `master` `GainNode`: `0.9` when unmuted, `0` when muted (persisted under `muted` in `Store`).
  - **Synthetic Convolution Reverb:** `ConvolverNode` fed by a 2-channel exponentially decaying noise impulse buffer (`2.8 s`, decay `2.4`) via an auxiliary `send` bus.

## 2. Continuous Multi-Layer Engine & Ambience Graph

Persistent oscillators and looped 2-second noise buffers are modulated smoothly every frame via `setTargetAtTime(val, ctx.currentTime, tc)` to avoid zipper noise:

| Layer | Signal Path | Live Modulation |
| --- | --- | --- |
| **V6 Core** | `sawtooth (f)` + `square (0.5f)` + `sawtooth (2.01f)` → `lowpass` → `out` → `pan` | `f = (rpm / 20) * ps`; `lp = 260 + load * 1500 + rpm * 0.18` |
| **Intake Noise** | Looping white noise → `bandpass (900 Hz, Q 1.8)` → `gi` → `lp` | `gi = 0.15 + load * 0.35` |
| **Flux Hum** | `sine (wh)` → `whG` → `trem` (modulated by `lfo` `sine`) → `pan` | `wh = (260 + ratio^1.5 * 1350) * ps`; `lfo = 3 + ratio^3 * 22` |
| **Wind Rush** | Looping noise → `bandpass (wbp, Q 0.6)` → `wG` → `comp` | `wbp = 500 + ratio * 1600`; `wG = ratio^2 * 0.07 * vol` |
| **Ambience** | Rain (`highpass 1400` → `lowpass 7500`) + City hum (`lowpass 150`) | Rain gain driven by `PAL.cur.rain * PARAMS.rainDensity` |

Where `ratio = clamp(mph / 88, 0, 1.1)` and `ps = 0.72 + 0.28 * (ts ?? 1)` shifts pitch downward during slow-motion (`ts = 0.4`). Stereo panning (`StereoPannerNode`) projects the target's NDC X coordinate clamped to `[-0.85, 0.85]`.

## 3. One-Shot SFX Triggers

All one-shot effects spawn short-lived `OscillatorNode` (`tone`) or `AudioBufferSourceNode` (`burst`) voices routed into `comp` and optionally `send` (wet reverb) with stereo panning:

- `spawn(pan)` — Interceptor materialization sweep + filtered noise burst
- `lockTick(progress)` / `locked()` — Lock-on dwell ticks rising with progress, plus confirmation chime
- `capture(combo, pan)` — Musical chord scaled chromatically by `combo` + punchy bass thump
- `shift(pan)` — Crisp bandpass noise burst on gear upshifts (`1 -> 2 -> 3 -> 4 -> 5`)
- `crackle(pan)` — High-pass electrical crackle above `74` MPH
- `discharge(step, pan)` — Sequential pre-88 MPH plasma discharge sweeps (`84`, `86`, `87.3` MPH)
- `escape(pan)` — 88 MPH boom, sub drop, and sweeping filtered noise
- `flyby()` — Two-stage stereo Doppler whoosh for Act IV
- `thunder(dist)` — Distance-delayed lightning snap and low-pass rumble
- `powerup()` / `hazard()` / `absorb()` — Item pickup chime, Sentinel Drone interference buzz, and rift absorption ticks
- `eraJump()` / `whistle()` / `chuff(pan)` — Era transition sweep, Chronal Locomotive 3-tone steam whistle, and chuff pulses
- `gameOver()` / `ui()` — Game-over descending dual sawtooth and UI click blip
