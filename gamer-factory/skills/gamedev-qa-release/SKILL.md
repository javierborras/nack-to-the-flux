---
name: gamedev-qa-release
description: >-
  Deterministic static auditing, playtest QA, and web release packager for
  Vite + TypeScript browser games (itch.io, Cloudflare Pages, GitHub Pages, IIS).
  Use when auditing hot-loop performance, verifying WebGL/React memory cleanup,
  checking relative paths, or building and zipping a distributable web release.
---

# GameDev QA & Web Release

Audit browser game code deterministically with PowerShell, verify runtime memory/frame-rate invariants, and package clean static web builds ready for `itch.io` or static hosting.

## 1. Routing (Progressive Disclosure)

- **QA, memory leak, React re-render & frame-rate verification checklist:** [qa-and-perf-checklist.md](references/qa-and-perf-checklist.md)
- **itch.io, Cloudflare Pages, GitHub Pages & IIS deployment specifics:** [web-publishing-guide.md](references/web-publishing-guide.md)
- **Static Performance & Invariant Auditor:** [audit-game.ps1](scripts/audit-game.ps1)
- **Production Build & Release ZIP Packager:** [pack-web-release.ps1](scripts/pack-web-release.ps1)

## 2. Standard Verification Workflow

1. **Typecheck & Static Audit:**
   Run the PowerShell auditor against `src` (or a specific simulation file):
   ```powershell
   powershell -ExecutionPolicy Bypass -File <skill-dir>/scripts/audit-game.ps1 -TargetPath src -ProjectDir .
   ```
   Verify `"ok": true` (`highIssues: 0`) or confirm every flagged allocation is strictly inside one-time startup/model-builder paths, never inside `update*`, `step*`, `useFrame`, or `render*`.
2. **Playtest & Lifecycle Gate:**
   Check all items in [qa-and-perf-checklist.md](references/qa-and-perf-checklist.md), including retry resets, `visibilitychange` auto-pause, `AudioContext` unlock, and zero console errors.
3. **Build & Package Release:**
   ```powershell
   powershell -ExecutionPolicy Bypass -File <skill-dir>/scripts/pack-web-release.ps1 -ProjectDir . -Platform itch -OutZip release-web.zip
   ```
   Confirm `vite.config.*` uses `base: './'`, `dist/index.html` contains no `/assets/` root-absolute URLs, and `index.html` sits at the root of the output `.zip`.
