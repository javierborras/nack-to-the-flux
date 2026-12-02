# ADR-0007: Procedural Assets Without External Files

- **Status:** Accepted
- **Date:** 2026-12-01

## Context

External `.glb` models, `.png` textures, or `.mp3` audio files introduce broken-asset risks, CORS/CDN failures, and slow startup times.

## Decision

Generate all 3D models (`ExtrudeGeometry`, `RoundedBoxGeometry`, `TorusGeometry`, `TubeGeometry`, `CylinderGeometry`, `CapsuleGeometry`), all surface textures (`TEX.*`, dynamic license plate and grille badge `CanvasTexture`s, and 6 `makeBackdrop` era panoramas), all environment reflection maps (`PMREMGenerator`), and all Web Audio synthesis procedurally in code.

## Consequences

- Zero external network requests required for game assets (aside from optional Google Fonts in `index.html`, with system font fallbacks).
- Dynamic lore values (`LORE_CONFIG.plateText`, `LORE_CONFIG.grilleBadge`) update 3D vehicle meshes automatically without re-authoring external textures.
- Trade-off: adding optional `.glb` overrides in the future requires introducing an `AssetRegistry` loader layer (noted in [Roadmap](../development/roadmap.md)).
