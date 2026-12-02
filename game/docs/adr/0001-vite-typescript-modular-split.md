# ADR-0001: Vite + TypeScript Modular Split

- **Status:** Accepted
- **Date:** 2026-12-01

## Context

The prototype originated as a 2,994-line single-file HTML monolith (`<script type="module">` with an importmap pointing to CDN Three.js and `lil-gui`). While convenient for initial prototyping, a single file made parallel feature work, static type checking, and clean separation between lore, simulation, rendering, audio, and UI difficult.

## Decision

Split the monolith into a Vite 5 + strict TypeScript (`strict: true`, `noImplicitAny: true`) project organized by responsibility (`config/`, `core/`, `sim/`, `models/`, `render/`, `audio/`, `ui/`, `styles/`) with local npm dependencies (`three@0.160.0`, `lil-gui@0.19.2`, `@types/three@0.160.0`) while keeping execution order and physics/audio semantics identical. Avoid circular module dependencies via an explicit `setOnEraSelect` callback between `ui/hud.ts` and `sim/input.ts`.

## Consequences

- Full compile-time type safety via `npm run typecheck` and deterministic production bundling via `npm run build`.
- No runtime CDN importmap dependency.
- Initialization order remains explicit in `src/core/boot.ts` (e.g., `renderer` initializes before `textures` reads `getMaxAnisotropy()`).
