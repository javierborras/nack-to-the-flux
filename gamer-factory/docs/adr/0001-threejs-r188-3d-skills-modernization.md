# ADR-0001: Three.js r188 Modernization for 3D Technical Design Skills

> **In one line:** Modernize Gamer Factory's 3D skills (and the repo's conceptual `3d-games` reference) to cover Three.js r188 WebGPU/TSL, `RenderPipeline`, `BatchedMesh`, `three/addons/` loaders, animation/IK, and spatial physics while keeping full WebGL2/R3F compatibility.

- **Status**: Done
- **Date**: 2026-12-26
- **Approved by**: Project Operator, 2026-12-26
- **Order**: 1 - first
- **Scope**: gamer-factory
- **Affects**: `gamer-factory/skills/gamedev-3d-engine`, `gamer-factory/skills/gamedev-asset-forge`, `gamer-factory/skills/gamedev-qa-release`, `.agent/skills/game-development/3d-games`

## Objective

Bring Gamer Factory's 3D technical design skills in line with Three.js r188 official documentation and examples so agents generate modern, backend-portable, memory-safe 3D web architectures across both WebGPU/TSL and WebGL2/React Three Fiber stacks, as well as games and interactive 3D viewers/configurators.

## No-goals

- Do not modify `game/` runtime source code or dependencies (`three@0.160.0` remains untouched).
- Do not modify `gamer-factory/starter-assets/`.
- Do not drop or break existing WebGL2, `EffectComposer`, `onBeforeCompile`, or `@react-three/fiber` guidance.
- Do not commit, push, or create branches on protected branch `develop`.

## Context

An audit of `https://threejs.org/docs/` (live revision **r188**), `https://threejs.org/examples/files.json`, and `https://threejs.org/manual/list.json` against the installed 3D skills exposed concrete gaps:

- **Backend & Shading:** Three.js r188 ships **254 WebGPU examples** vs. **216 WebGL examples**. `WebGPURenderer` automatically falls back to WebGL 2 when WebGPU is unavailable and initializes asynchronously via `await renderer.init()` or `renderer.setAnimationLoop()`. TSL (`three/tsl`) provides **144 Core Nodes** and **54 Addon TSL nodes**, replacing fragile GLSL `onBeforeCompile` patches. Existing skills documented only `WebGLRenderer` and GLSL.
- **Post-Processing Rename:** `PostProcessing` was **deprecated in Three.js r183** and renamed to `RenderPipeline` (`WebGPURenderer` only). Existing skills covered only `EffectComposer` + `UnrealBloomPass` + `ShaderPass`.
- **Multi-Geometry Batching:** `BatchedMesh` (Core) renders many objects sharing a material across *different* geometries in a single draw call; existing skills referenced only `InstancedMesh`.
- **Imports & Asset Pipeline:** Official docs use the `three/addons/...` import specifier (not legacy `three/examples/jsm/...`) and pair `GLTFLoader` with `DRACOLoader`, `KTX2Loader` (GPU-compressed textures), `MeshoptDecoder`, and `RoomEnvironment` / `GroundedSkybox`. Existing skills used legacy imports and only `GLTFLoader` + `DRACOLoader`.
- **Animation, IK & Spatial Physics:** Existing `gamedev-3d-engine` had no reference for `AnimationMixer`, `SkeletonUtils.clone`, `CCDIKSolver`, lightweight `Octree`+`Capsule`+`OBB` collisions, official `RapierPhysics`/`JoltPhysics` addons, or `CSS2DRenderer`/`CSS3DRenderer` diegetic UI.
- **Static QA Coverage:** `audit-game.ps1` checked WebGL allocations, `rAF` clamping, `setState` in loops, dynamic lights, and DPR caps, but did not flag legacy `three/examples/jsm/` imports, deprecated `PostProcessing`, or uninitialized `WebGPURenderer`.

## Decision

We will evolve the existing orthogonal 6-skill Gamer Factory architecture in place—keeping `SKILL.md` files lean under Progressive Disclosure (<= 120 lines)—by adding two focused references to `gamedev-3d-engine`, updating existing references for Three.js r188 dual-path coverage (`WebGPURenderer`/TSL/`RenderPipeline` alongside `WebGLRenderer`/`EffectComposer`/R3F), documenting KTX2/ORM/decal asset workflows in `gamedev-asset-forge`, adding three low-noise static rules to `gamedev-qa-release/scripts/audit-game.ps1`, adding a concise Three.js r188 mapping table to `.agent/skills/game-development/3d-games/SKILL.md`, and syncing the updated skills globally via `gamer-factory/scripts/install-skills.ps1`.

| Rejected alternative | Why not |
| --- | --- |
| Replace WebGL2 guidance completely with WebGPU-only | Existing projects (including `game/` on `three@0.160.0`) and many `@react-three/fiber` setups still target WebGL2. Dual-path routing avoids breaking them. |
| Add a new 7th `gamedev-webgpu` skill | Splits 3D rendering invariants across two overlapping skills and increases activation ambiguity, violating Gamer Factory's 6 orthogonal skills design. |
| Edit `~/.gemini/config/skills/` directly | Violates `gamer-factory/docs/architecture.md`; `gamer-factory/skills/` is the versioned source of truth installed via `install-skills.ps1`. |
| Upgrade `game/package.json` to Three.js r188 in the same ADR | Out of scope and introduces breaking changes in an unrelated runtime app; tracked separately if requested. |

## Consequences

### Upsides

- Dual-path guidance cleanly supports both modern Three.js r188 (`WebGPURenderer`, TSL, `RenderPipeline`, `ClusteredLightsNode`) and existing WebGL2/R3F apps.
- Progressive disclosure keeps `SKILL.md` context cost low while offering copy-paste-ready patterns for `BatchedMesh`, `KTX2Loader` + `MeshoptDecoder`, `RoomEnvironment`, Rendering On Demand, `AnimationMixer`/IK, `Octree`+`Capsule`, and `RapierPhysics`.
- Automated static auditing catches legacy `three/examples/jsm/` imports, deprecated `PostProcessing` (r183+), and uninitialized `WebGPURenderer` instances.

### Downsides / tradeoffs

- Two new reference files under `gamedev-3d-engine/references/` increase total docs volume slightly (only loaded when routed).
- Maintaining dual WebGL2 + WebGPU equivalence tables requires keeping both paths synchronized when Three.js ships future API renames.

### Accepted debt

none.

### Consumer surfaces

- Installed global skills under `D:\Users\superadmin\.gemini\config\skills\` (`gamedev-3d-engine`, `gamedev-asset-forge`, `gamedev-qa-release`), updated in Phase 4 via `gamer-factory/scripts/install-skills.ps1`.
- Local repository conceptual skill `.agent/skills/game-development/3d-games/SKILL.md`, updated in Phase 3.

## Phases

- [x] **Phase 1** — Author `000-index.md` and `0001-threejs-r188-3d-skills-modernization.md` under `gamer-factory/docs/adr/`.
- [x] **Phase 2** — Modernize `gamer-factory/skills/gamedev-3d-engine` (`SKILL.md`, 2 new references, 3 updated references).
- [x] **Phase 3** — Update `gamedev-asset-forge`, `gamedev-qa-release` (`audit-game.ps1` + checklist), and `.agent/skills/game-development/3d-games/SKILL.md`.
- [x] **Phase 4** — Run `validate-skills.ps1`, run `audit-game.ps1` on `game/src` and smoke-test fixtures (bad + fixed), and sync installed skills via `install-skills.ps1 -Verify`.
- [x] **Phase 5** — Close `ADR-0001` (set Status `Done`, record verified `## Result`, update `000-index.md`, remove `NEXT SESSION PROMPT`).

## Exit criteria

- `gamer-factory/scripts/validate-skills.ps1` outputs `"ok":true`, `"errors":[]`, `"warnings":[]`, and `gamedev-3d-engine` shows `linksChecked: 6`.
- `audit-game.ps1` runs cleanly on `game/src` (exit 0) without false-positive WebGPU/PostProcessing hits, catches all 3 new rules on the bad smoke-test fixture, and reports `totalIssues: 0` on the fixed smoke-test fixture.
- `install-skills.ps1 -Skills gamedev-3d-engine,gamedev-asset-forge,gamedev-qa-release -Verify` succeeds and installs all new/updated files under `D:\Users\superadmin\.gemini\config\skills\`.
- No files under `game/` or `gamer-factory/starter-assets/` are modified, and no stray scratch files remain in the repository.

## Result

Shipped all Three.js r188 dual-path modernizations with zero divergence from the decision:
- Added `references/webgpu-tsl-and-pipeline.md` and `references/animation-and-physics-3d.md`; updated `SKILL.md` (35 lines, 6 links), `scene-r3f-and-lifecycle.md`, `procedural-3d-and-pbr.md`, and `hdr-vfx-and-shaders.md` under `gamer-factory/skills/gamedev-3d-engine/`.
- Updated `gamedev-asset-forge/references/engine-integration.md`, `gamedev-qa-release/scripts/audit-game.ps1` (+3 rules: `LEGACY_THREE_JSM_IMPORT`, `DEPRECATED_POSTPROCESSING`, `WEBGPU_UNINITIALIZED`), `gamedev-qa-release/references/qa-and-perf-checklist.md`, and `.agent/skills/game-development/3d-games/SKILL.md`.
- Verified: `validate-skills.ps1` returned `{"ok":true,"skillsValidated":6,"psScriptsChecked":5,"warnings":[],"errors":[]}` (`gamedev-3d-engine`: 35 lines, `linksChecked: 6`).
- Verified: `audit-game.ps1` ran cleanly on `game/src` (exit 0; 0 `WebGPURenderer`/`PostProcessing` hits; 13 genuine `three/examples/jsm/` low-severity hits; pre-existing `HOT_LOOP_ALLOC_THREE` items untouched), flagged all 3 new rules on `audit-smoke-bad.ts`, and reported `totalIssues: 0` on `audit-smoke-good.ts`.
- Verified: `install-skills.ps1 -Skills gamedev-3d-engine,gamedev-asset-forge,gamedev-qa-release -Verify` synced all 3 skills and all 6 `gamedev-3d-engine` references to `D:\Users\superadmin\.gemini\config\skills\`.
- No files under `game/` or `gamer-factory/starter-assets/` were modified; smoke-test fixtures live outside the repo in the conversation scratch directory.
