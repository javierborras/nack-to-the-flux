# ADR-0003: HDR Postprocessing Pipeline

- **Status:** Accepted
- **Date:** 2026-12-01

## Context

Standard SDR rendering clips emissive highlights and loses cinematic glow contrast on thruster plumes, plasma arcs, lightning, and neon skylines.

## Decision

Render into a `THREE.HalfFloatType` `WebGLRenderTarget` (with 4x MSAA on WebGL2 and `antialias: false` on the `WebGLRenderer`) processed by `EffectComposer` (`RenderPass -> UnrealBloomPass -> ShaderPass(FilmShader) -> OutputPass`), paired with `ACESFilmicToneMapping` and `toneMapped: false` HDR emissive materials (`color * multiplier > 1.0`). On `'baja'` quality, bypass the composer (`useComposer = false`) for direct rendering.

## Consequences

- Crisp HDR bloom above threshold `0.86`, per-era 3-channel color grading (`uGrade`), vignette, chromatic aberration, and film grain.
- Requires `OutputPass` at the end of the composer chain so ACES Filmic tone mapping and `SRGBColorSpace` conversion occur once at final output.
