# Spec 00 — Fuentes Aprobadas de Assets y Biblioteca Local (`gamer-factory`)

> **Regla Local-First:** Antes de buscar o descargar recursos externos para cualquier nueva feature SDD, revisar primero el inventario offline en [MANIFEST.json](file:///d:/Repo/volveralfuturo/gamer-factory/starter-assets/MANIFEST.json) dentro de `gamer-factory/starter-assets/`. Solo cuando falte un asset específico se acude a las fuentes externas curadas abajo o a `gamedev-asset-forge`.

---

## Biblioteca Offline Lista en `gamer-factory/starter-assets/`

- `icons-hud/` — 30 íconos SVG vectoriales para HUD (de `game-icons/icons`, CC BY 3.0).
- `maps/ldtk/` — Proyectos de ejemplo oficiales de LDtk (platformer + top-down) con sus atlas PNG.
- `maps/tiled/` — Ejemplos oficiales de Tiled (`.tmx`, `.tsx`, `.png`) + `sample-platformer.tmj` (Tiled JSON v1.10 listo para `fetch()`).
- `models-3d/` — 4 modelos `.glb` livianos para Three.js (`Fox.glb`, `CesiumMilkTruck.glb`, `Duck.glb`, `RiggedSimple.glb`).
- `audio/` — `sfx-presets.json` (12 presets retro estilo jsfxr) + `sfx-synth.ts` (sintetizador Web Audio TypeScript).
- `engines/` — 4 boilerplates listos para `npm install && npm run dev` (`canvas2d-ts`, `phaser3-ts`, `pixi8-ts`, `threejs-ts`) con `base: './'`, `dt` acotado y `window.render_game_to_text()`.

---

## 1. Packs Completos (Sprites, Escenarios, UI y Vectores)

| Plataforma | URL completa | Especialidad |
| --- | --- | --- |
| **Kenney.nl** | https://kenney.nl/assets | Sprites 2D, SVG originales, tilesets, UI, 3D low-poly y audio (todo CC0). |
| **itch.io (Free Game Assets)** | https://itch.io/game-assets/free | Pixel art, escenarios *parallax*, personajes animados y GUI. |
| **itch.io (Filtro CC0 directo)** | https://itch.io/game-assets/free/tag-cc0 | Mismo catálogo filtrado únicamente por licencia de dominio público (CC0). |
| **OpenGameArt.org** | https://opengameart.org/ | Sprites, tilesets, mapas, texturas y música retro. |
| **CraftPix.net (Freebies)** | https://craftpix.net/freebies/ | Escenarios vectoriales 2D, personajes y kits de interfaz gratuitos. |

---

## 2. Imágenes Vectoriales (SVG) e Íconos para HUD

* **Game-icons.net (Web):** https://game-icons.net/
* **Game-icons (Repo GitHub para bajar en bloque):** https://github.com/game-icons/icons
* **SVG Repo:** https://www.svgrepo.com/

---

## 3. Mapas, Tilesets y Escenarios

* **Ansimuz (Packs de escenarios y parallax):** https://ansimuz.itch.io/
* **Tiled Map Editor (Editor de mapas JSON):** https://www.mapeditor.org/
* **LDtk (Editor moderno de niveles JSON):** https://ldtk.io/

---

## 4. Modelos 3D Livianos (Three.js / WebGL)

* **Quaternius (Packs `.glb`/`.gltf` CC0):** https://quaternius.com/
* **Poly Pizza (Modelos 3D low-poly gratuitos):** https://poly.pizza/

---

## 5. Audio (Efectos y Música)

* **Freesound.org (Efectos de sonido):** https://freesound.org/
* **jsfxr (Generador procedural de efectos retro):** https://sfxr.me/

---

## Verificación de Licencias

Consultar [LICENSES.md](file:///d:/Repo/volveralfuturo/gamer-factory/starter-assets/LICENSES.md) antes de distribuir cualquier asset incluido en `gamer-factory/starter-assets/` o descargado desde estas fuentes (registrar atribuciones CC-BY en el `CREDITS.md` del juego destino cuando corresponda).
