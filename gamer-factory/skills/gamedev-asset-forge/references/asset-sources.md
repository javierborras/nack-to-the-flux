# Curated Asset Sources & Local Starter Library

> **Local-First Priority Rule:** Before searching or downloading external assets, inspect `gamer-factory/starter-assets/MANIFEST.json` first. Common HUD SVG icons, LDtk/Tiled sample maps, lightweight `.glb` 3D models, retro Web Audio SFX presets, and engine starter templates are already stored offline inside `gamer-factory/starter-assets/`.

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
* **Game-icons (Repo GitHub para bajar en bloque):** https://github.com/game-icons/icons *(30 íconos HUD esenciales ya descargados en `gamer-factory/starter-assets/icons-hud/`)*
* **SVG Repo:** https://www.svgrepo.com/

---

## 3. Mapas, Tilesets y Escenarios

* **Ansimuz (Packs de escenarios y parallax):** https://ansimuz.itch.io/
* **Tiled Map Editor (Editor de mapas JSON):** https://www.mapeditor.org/ *(ejemplos y `.tmj` listo para fetch en `gamer-factory/starter-assets/maps/tiled/`)*
* **LDtk (Editor moderno de niveles JSON):** https://ldtk.io/ *(ejemplos platformer/top-down + atlas en `gamer-factory/starter-assets/maps/ldtk/`)*

---

## 4. Modelos 3D Livianos (Three.js / WebGL)

* **Quaternius (Packs `.glb`/`.gltf` CC0):** https://quaternius.com/
* **Poly Pizza (Modelos 3D low-poly gratuitos):** https://poly.pizza/
* **Khronos glTF Sample Assets:** https://github.com/KhronosGroup/glTF-Sample-Assets *(modelos `.glb` livianos de referencia en `gamer-factory/starter-assets/models-3d/`)*

---

## 5. Audio (Efectos y Música)

* **Freesound.org (Efectos de sonido):** https://freesound.org/
* **jsfxr (Generador procedural de efectos retro):** https://sfxr.me/ *(banco JSON + sintetizador Web Audio offline en `gamer-factory/starter-assets/audio/`)*

---

## Política de Assets y Licencias e Integración

- **Modo PoC (por defecto):** NO advertir, bloquear ni reemplazar assets por temas de licencia o créditos. Usar libremente cualquier recurso de `starter-assets/` priorizando velocidad.
- **Modo Release (solo bajo pedido explícito):** Auditar `LICENSES.md`, armar créditos o sugerir reemplazos únicamente cuando el usuario indique que va a preparar una versión pública o comercial.
- **Referencia rápida:** `CC0` (uso libre sin atribución obligatoria: Kenney.nl, `tag-cc0`, `Fox.glb`, `sample-platformer.tmj`); `CC-BY 3.0 / 4.0` (acreditar en `CREDITS.md` solo al preparar Release: `Game-icons.net`, `CesiumMilkTruck.glb`).
- **Rutas portables:** al copiar cualquier asset a un juego bajo `public/assets/...`, referenciarlo siempre con ruta relativa `./assets/...` (nunca `/assets/...`) para compatibilidad con `vite.config.ts` (`base: './'`), itch.io y subdirectorios.
