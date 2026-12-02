---
name: gamedev-audio-feel
description: >-
  Procedural Web Audio API DSP and game-feel ("juice") specialist for browser
  games with zero external MP3/WAV dependencies. Use when synthesizing SFX,
  continuous vehicle/ambience audio, adaptive procedural music, gesture audio
  unlock, hit-stop, squared trauma screen shake, or slow-motion pitch scaling.
---

# GameDev Audio & Game Feel

Deliver responsive, zero-dependency Web Audio DSP and tactile game feel ("juice") that runs reliably on desktop and mobile browsers without missing or slow audio assets.

## 1. Routing (Progressive Disclosure)

Load **only** the reference needed for the current task:

- **Singleton `AudioContext`, gesture unlock, master compressor, reverb & lifecycle:** [web-audio-dsp-graph.md](references/web-audio-dsp-graph.md)
- **SFX recipes (laser, explosion, pickup, UI) & continuous engine/wind/rain DSP:** [synth-sfx-and-engines.md](references/synth-sfx-and-engines.md)
- **Lookahead procedural music, hit-stop, trauma shake & reduced-motion rules:** [adaptive-music-and-feel.md](references/adaptive-music-and-feel.md)

## 2. Mandatory Audio & Feel Invariants

1. **Single Persistent `AudioContext`:** Never instantiate a new `AudioContext` per sound effect or component mount. Share one singleton engine across the game.
2. **Gesture Unlock Before Playback:** Initialize or `await ctx.resume()` inside the first user `pointerdown` / `keydown` gesture (`BOOT` / "Play" button) so sound works immediately without browser autoplay blocks.
3. **Master Limiter / Compressor Protection:** Route all voices through a `DynamicsCompressorNode -> masterGain -> ctx.destination` to prevent harsh digital clipping during overlapping explosions.
4. **Anti-Zipper Modulation & Cleanup:** Modulate continuous oscillator frequencies/gains via `setTargetAtTime(val, ctx.currentTime, 0.03..0.05)` and cap simultaneous one-shot SFX voices. Always disconnect/stop nodes or suspend on `destroy()` and `visibilitychange`.
5. **Time-Scale Separation for Juice:** Run `hitStop` decay, camera trauma shake (`trauma * trauma`), and HUD lock-on progress on `realDt`, while simulation entities run on `physicsDt = simDt * timeScale`. Respect `prefers-reduced-motion`.
