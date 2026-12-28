# Documentation Index

Architecture reference, lore decoupling guide, developer handbook, roadmap, and Architecture Decision Records (ADRs) for **88 MPH: Flux Chase**.

## Architecture

- [System Overview](architecture/overview.md) — Module layers, boot sequence, frame loop, adaptive DPR, and Finite State Machine (`BOOT -> INTRO -> TITLE -> PLAYING <-> PAUSED -> OVER`, plus `ARCADE`, `VOYAGE`, and `SHOWCASE`).
- [Simulation & Physics](architecture/simulation.md) — 5-gear drivetrain, speed-aware steering, `gameCam` containment, 88 MPH escape with twin fire trails, dwell lock-on, hit-stop, slow-mo, and entity cadence.
- [Rendering, PBR & VFX](architecture/rendering.md) — HDR `EffectComposer`, `FilmShader`, constant 5-light budget, `PMREMGenerator` environment maps, `InstancedMesh` cityscapes, pooled VFX, procedural models, and era backdrops.
- [Audio DSP](architecture/audio.md) — Persistent Web Audio graph, gesture unlock, RPM-driven engine synthesis, stereo panning, slow-mo pitch scaling, and one-shot SFX.
- [UI, Diegetic HUD & Intro Director](architecture/ui-hud.md) — `HudStore` dirty-checking, `hydrateUI()`, 2D canvas overlay, Temporal Coordinates LED drawer, 7-act intro sequence, Command Hub, and accessibility controls.

## Content & Lore

- [Lore & Content Guide](lore-and-content.md) — `LORE_CONFIG` schema, `fmt()` token interpolation, adding eras and `landmarkType` painters, and `fluxchase.v3.*` persistence keys.

## Development & Roadmap

- [Development Guide](development/guide.md) — Setup, coding conventions, verification checklist, lore leak checks, and static performance audit usage.
- [Roadmap & Known Gaps](development/roadmap.md) — Resolved baseline milestones and remaining backlog (GLB `AssetRegistry` slots, WebGL teardown/context recovery, static audit refinements, and self-hosted font fallback).

## Architecture Decision Records (ADRs)

- [ADR Template](adr/0000-template.md)
- [ADR-0001: Vite + TypeScript Modular Split](adr/0001-vite-typescript-modular-split.md)
- [ADR-0002: Lore Config Decoupling](adr/0002-lore-config-decoupling.md)
- [ADR-0003: HDR Postprocessing Pipeline](adr/0003-hdr-postprocessing-pipeline.md)
- [ADR-0004: Constant 5-Light Budget](adr/0004-constant-light-budget.md)
- [ADR-0005: Zero-GC Hot Loop and HudStore Cache](adr/0005-zero-gc-hot-loop-and-hudstore.md)
- [ADR-0006: Reference Camera and Screen Containment](adr/0006-reference-camera-and-screen-containment.md)
- [ADR-0007: Procedural Assets Without External Files](adr/0007-procedural-assets-no-external-files.md)
- [ADR-0008: Twin Fire Trails on 88 MPH Escape](adr/0008-twin-fire-trails-on-escape.md)
- [ADR-0009: Cross-Platform Player Identity, Main Menu Hub, and SOLID Score Backend](adr/0009-cross-platform-identity-and-scores-backend.md)
- [ADR-0010: Main Menu Hub Viewport Polish, Vendor Chunking, and Production QA](adr/0010-menu-hub-viewport-polish-and-production-qa.md)
- [ADR-0011: Voyage 360 Sandbox, Static Asset Amendment, HDR/Vite Hardening, and Test/A11y Suite](adr/0011-voyage-sandbox-static-assets-and-hdr-vite-hardening.md)
