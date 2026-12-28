# Gamer Factory — Starter Assets & Engine Kits (Offline)

Biblioteca local de recursos comunes, mapas de ejemplo, modelos `.glb` livianos, síntesis SFX retro y boilerplates de motores web lista para copiar a nuevos proyectos sin buscar ni descargar cada vez lo básico.

## Contenido

```text
starter-assets/
├── MANIFEST.json          # Índice machine-readable de todos los archivos, tamaños y licencias
├── LICENSES.md            # Detalle de licencias y créditos requeridos
├── icons-hud/             # 30 íconos SVG vectoriales para HUD (Game-icons.net, CC BY 3.0)
├── maps/
│   ├── ldtk/              # Proyectos ejemplo LDtk (platformer & top-down) + atlas PNG
│   └── tiled/             # Ejemplos Tiled (.tmx/.tsx/.png) + sample-platformer.tmj (JSON v1.10)
├── models-3d/             # 4 modelos .glb livianos (Fox, CesiumMilkTruck, Duck, RiggedSimple)
├── audio/                 # Banco de 12 presets retro (sfx-presets.json) + sfx-synth.ts (Web Audio)
└── engines/               # 4 templates Vite + strict TypeScript con window.render_game_to_text():
    ├── canvas2d-ts/       # HTML5 Canvas 2D + helper loadTiledMap()
    ├── phaser3-ts/        # Phaser 3 (pixelArt: true, scale RESIZE)
    ├── pixi8-ts/          # PixiJS v8 (scaleMode: 'nearest')
    └── threejs-ts/        # Three.js + GLTFLoader + disposeScene()
```

## Cómo Usar en un Nuevo Juego

1. **Copiar solo lo necesario** hacia `public/assets/...` (assets estáticos) o `src/audio/` (`sfx-synth.ts` + `sfx-presets.json`).
2. **Arrancar un motor desde cero:** copiar cualquiera de `engines/<motor>/` al directorio del nuevo proyecto y ejecutar:
   ```bash
   npm install
   npm run dev
   ```
3. **Referenciar siempre con rutas relativas (`./assets/...`)** para mantener compatibilidad con `vite.config.ts` (`base: './'`), `itch.io` y `web-game-qa`.
4. **Verificar licencias** en [LICENSES.md](LICENSES.md) antes de publicar.
