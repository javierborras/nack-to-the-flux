# ADR-0004: Constant 5-Light Budget

- **Status:** Accepted
- **Date:** 2026-12-01

## Context

Adding or removing Three.js lights dynamically (e.g., per explosion, lightning strike, or collectible) triggers shader recompilation across every PBR material in the scene, causing visible frame hitches.

## Decision

Pre-allocate an invariant 5-light rig at startup and never add or remove lights at runtime:
1. `hemi` (`HemisphereLight`)
2. `moon` (`DirectionalLight` with shadow map)
3. `fxLight` (`PointLight` at intensity `0`, relocated via `pulseLight()` and decayed exponentially)
4. `vehicle.spot` (`SpotLight`)
5. `vehicle.glowLight` (`PointLight`)

Use `toneMapped: false` emissive meshes and additive sprites for all additional visual highlights.

## Consequences

- Zero runtime shader recompilation stutters during lightning strikes, captures, or 88 MPH escapes.
- New 3D models or effects must reuse `fxLight` or emissive materials rather than instantiating additional `THREE.*Light` objects.
