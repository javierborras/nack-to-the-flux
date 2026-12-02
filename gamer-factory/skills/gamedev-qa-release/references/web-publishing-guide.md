# Web Publishing & Packaging Guide (`itch.io`, Pages, Static Hosting)

## 1. Vite Configuration for Portable Builds

Always configure `base: './'` in `vite.config.ts` so generated `dist/index.html` loads JS, CSS, and `public/` assets with relative paths (`./assets/...`) instead of root-absolute `/assets/...`:

```ts
import { defineConfig } from 'vite';

export default defineConfig({
  base: './',
});
```

- Reference optional files placed in `public/` (like `./models/car.glb` or `./draco/`) with `./` relative paths, never `/models/...`, unless deploying exclusively at a dedicated domain root.

## 2. Publishing to `itch.io` (HTML5 Embed)

`itch.io` serves games inside a sandboxed iframe under a nested CDN subpath:
- **ZIP Root Requirement:** Compress the **contents** of `dist/` (`dist/*`), NOT the `dist/` folder itself. Opening the `.zip` must show `index.html` at the top level.
- **Audio & Focus Inside Iframe:** Show an interactive `BOOT` / "Play" button inside the canvas viewport so the user's click both unlocks `AudioContext` and focuses the iframe for keyboard controls (`Space`, `WASD`, arrows).
- **Viewport Sizing:** Use `width: 100%; height: 100dvh; overflow: hidden;` and handle `ResizeObserver` so both embedded (`960x540` / `1280x720`) and itch.io Fullscreen button transitions resize crisply.
- **No `SharedArrayBuffer` Unless Needed:** Avoid requiring COOP/COEP headers unless using multi-threaded WASM (in itch.io settings, enable *"SharedArrayBuffer support"* only if strictly required).

## 3. Cloudflare Pages / GitHub Pages / Static IIS

- **Cloudflare Pages:** Output directory `dist`, build command `npm run build`. Add `public/_headers` if custom cache-control or security headers are needed.
- **GitHub Pages (Project Subpath `username.github.io/repo/`):** `base: './'` works automatically for SPAs without server rewrites; avoid `history.pushState` routes without hash fallback.
- **Static IIS (`web.config`):** Ensure MIME types for `.glb` (`model/gltf-binary`), `.wasm` (`application/wasm`), `.mjs` (`application/javascript`), and `.json` (`application/json`) are explicitly mapped in `public/web.config` if IIS lacks them by default.
