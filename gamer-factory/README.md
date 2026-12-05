# Gamer Factory — Suite Modular de Skills para Videojuegos Web en Antigravity

Suite versionada, documentada y reinstalable de **6 skills ortogonales** para diseñar, programar, generar/convertir assets, sonorizar, auditar y publicar videojuegos web de alto rendimiento en **Antigravity**.

Soporta tanto **Vanilla TypeScript + Vite** como **React + Vite + TypeScript**, cubriendo **HTML5 Canvas 2D**, **PixiJS v8**, **Phaser 3**, **Three.js**, **React Three Fiber (R3F)**, **Web Audio DSP procedural**, **conversión de imágenes/mockups a assets** y **empaquetado estático** (`itch.io`, Cloudflare Pages, GitHub Pages e IIS).

---

## Arquitectura de la Suite (6 Skills)

| Skill | Responsabilidad | Cuándo se activa |
| --- | --- | --- |
| [`gamedev-architect`](skills/gamedev-architect/SKILL.md) | Orquestador maestro e invariantes universales (FSM, `dt` acotado/fijo, zero-GC pools, puente React ↔ Canvas, input unificado, `lore.config.ts`, `F3` + `lil-gui`) | Al iniciar, arquitectar o refactorizar cualquier juego web |
| [`gamedev-2d-engine`](skills/gamedev-2d-engine/SKILL.md) | Motores 2D (`Canvas 2D`, `PixiJS v8`, `Phaser 3`), cámara 2D, pixel-art crisp, AABB/Spatial Hash, coyote time, input buffer, sprites procedurales `OffscreenCanvas` | Juegos 2D, platformers, arcade, top-down o shooters 2D |
| [`gamedev-3d-engine`](skills/gamedev-3d-engine/SKILL.md) | Motores 3D (`Three.js`, `React Three Fiber`), modelado hard-surface procedural, `AssetRegistry` con slots GLTF/DRACO, PBR/PMREM, `InstancedMesh`, HDR Bloom + shaders, `.dispose()` | Juegos 3D, vehículos, vuelos, shaders o escenas Three.js/R3F |
| [`gamedev-audio-feel`](skills/gamedev-audio-feel/SKILL.md) | Síntesis procedural Web Audio API (cero MP3/WAV), bus maestro con compresor y reverb sintética, SFX, motores continuos, música adaptativa, hit-stop y trauma screen shake | Audio retro/procedural, feedback táctil ("juice") o DSP sin assets |
| [`gamedev-asset-forge`](skills/gamedev-asset-forge/SKILL.md) | Pipeline de imagen/mockup a asset de juego (personajes, elementos, paisajes y mockups UI): análisis visual, hasta 3 rondas guiadas × 2 preguntas, `image-generator` + post-proceso PowerShell (alpha real, trim, pixel/smooth resize, `*-flash.png`, `.atlas.json`) | Al subir fotos, bocetos, paisajes o mockups para transformarlos e integrarlos al juego |
| [`gamedev-qa-release`](skills/gamedev-qa-release/SKILL.md) | Auditor estático PowerShell (`audit-game.ps1`), checklist QA, empaquetado ZIP limpio para `itch.io` (`pack-web-release.ps1`) y guías de deploy estático | Al auditar rendimiento, verificar memoria o preparar un build web |

---

## Estructura del Directorio

```text
gamer-factory/
├── README.md
├── docs/
│   └── architecture.md              # Modelo Progressive Disclosure y evolución de la suite
├── scripts/
│   ├── validate-skills.ps1          # Valida frontmatter, límites de líneas, links y sintaxis PS1
│   └── install-skills.ps1           # Instala, actualiza o desinstala en global o workspace
├── starter-assets/                  # Biblioteca offline (SVG HUD, mapas LDtk/Tiled, .glb, SFX y 4 engine starters)
│   ├── MANIFEST.json
│   ├── LICENSES.md
│   ├── icons-hud/
│   ├── maps/
│   ├── models-3d/
│   ├── audio/
│   └── engines/
└── skills/
    ├── gamedev-architect/
    ├── gamedev-2d-engine/
    ├── gamedev-3d-engine/
    ├── gamedev-audio-feel/
    ├── gamedev-asset-forge/
    └── gamedev-qa-release/
```

> **Biblioteca Offline Lista (`starter-assets/`):** Antes de buscar assets comunes en la web, revisá [`starter-assets/MANIFEST.json`](starter-assets/MANIFEST.json). Incluye 30 íconos HUD en SVG, mapas de ejemplo LDtk y Tiled (`.ldtk`, `.tmx`, `.tmj`), 4 modelos `.glb` livianos para Three.js, sintetizador Web Audio con 12 presets retro y 4 boilerplates Vite + strict TypeScript (`canvas2d-ts`, `phaser3-ts`, `pixi8-ts`, `threejs-ts`). Ver [`starter-assets/README.md`](starter-assets/README.md).

---

## Instalación y Actualización (PowerShell)

### 1. Instalación global (recomendada para todos tus proyectos)

Copia los 6 skills en `~/.gemini/config/skills/` (por defecto `D:\Users\<usuario>\.gemini\config\skills\` en Windows) sin tocar tus demás skills globales:

```powershell
powershell -ExecutionPolicy Bypass -File .\gamer-factory\scripts\install-skills.ps1 -Verify
```

### 2. Instalación local en un proyecto específico

Si querés fijar una copia dentro de un repo puntual (`.agents/skills/`):

```powershell
powershell -ExecutionPolicy Bypass -File .\gamer-factory\scripts\install-skills.ps1 -WorkspaceDir "R:\mi-nuevo-juego" -Verify
```

### 3. Validación antes de commitear mejoras

Cada vez que edites un `SKILL.md`, referencia o script dentro de `gamer-factory/`:

```powershell
powershell -ExecutionPolicy Bypass -File .\gamer-factory\scripts\validate-skills.ps1
```

### 4. Reinstalación selectiva o desinstalación

```powershell
# Reinstalar solo 2 skills tras editarlos
powershell -ExecutionPolicy Bypass -File .\gamer-factory\scripts\install-skills.ps1 -Skills gamedev-2d-engine,gamedev-audio-feel -Verify

# Simular sin modificar archivos
powershell -ExecutionPolicy Bypass -File .\gamer-factory\scripts\install-skills.ps1 -DryRun

# Desinstalar únicamente los 6 skills gestionados por gamer-factory
powershell -ExecutionPolicy Bypass -File .\gamer-factory\scripts\install-skills.ps1 -Uninstall
```

---

## Ejemplos de Prompts para Activar el Set

- **Juego 2D en React + Canvas:** *"Usando `gamedev-architect`, `gamedev-2d-engine` y `gamedev-audio-feel`, creá un prototipo de roguelite 2D en Vite + React + TypeScript con HUD desacoplado, object pooling y SFX sintetizados."*
- **Juego 3D en Vanilla TS + Three.js:** *"Activá `gamedev-architect` y `gamedev-3d-engine` para armar un juego arcade 3D de carreras con `InstancedMesh`, HDR bloom y `lore.config.ts`."*
- **Foto o mockup a asset de juego:** *"Usá `gamedev-asset-forge` para transformar esta foto/boceto en un personaje pixel-art (o retrato HUD / fondo parallax) adaptado al proyecto."*
- **Auditoría y release para itch.io:** *"Ejecutá `gamedev-qa-release` sobre este proyecto, corregí cualquier issue crítico del auditor y empaquetá `release-web.zip` listo para itch.io."*

---

## Roadmap

- **`gamer-factory/tools/asset-workbench/` (Próxima iteración):** Componente visual local en Vite + React para arrastrar imágenes o spritesheets generados, ajustar en vivo la tolerancia de chroma-key y despill, previsualizar grillas de animación frame-by-frame sobre fondo ajedrezado real y exportar PNG + `.atlas.json` con un clic.
