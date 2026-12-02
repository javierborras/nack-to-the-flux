# Arquitectura de Gamer Factory

## 1. Principio de Diseño: Progressive Disclosure

Antigravity inyecta automáticamente en el contexto del agente únicamente el `name` y la `description` del frontmatter de cada `SKILL.md` instalado. El cuerpo del `SKILL.md` solo se carga cuando la tarea lo activa, y los archivos de `references/` o `scripts/` solo se leen si el stack detectado los necesita.

Por eso la suite sigue tres reglas estrictas:

1. **6 skills ortogonales en lugar de 1 monolito:** Un único skill gigante mezcla reglas de Canvas 2D, Three.js, React, audio, generación de assets y publicación, reduciendo la precisión de activación. Con 6 skills especializados, un juego 2D nunca carga reglas de shaders HDR 3D, y solo se cargan recetas de `image-generator` cuando transformás imágenes o mockups.
2. **`SKILL.md` livianos (< 120 líneas):** Solo contienen invariantes duras (lo que nunca debe romperse) y una tabla de enrutamiento hacia `references/` y `scripts/`.
3. **Referencias densas y determinísticas:** Todo patrón no trivial (fixed timestep, `HudStore`, `AssetRegistry`, `EffectComposer` HDR, DSP Web Audio, procesador alpha/atlas y scripts PowerShell con salida JSON) vive en `references/` y `scripts/` con código concreto listo para implementar.

---

## 2. Mapa de Fronteras entre Skills

```text
                                 ┌───────────────────────────┐
                                 │     gamedev-architect     │
                                 │  Loop, FSM, Input, Bridge │
                                 │  Data/Lore, Debug F3/GUI  │
                                 └─────────────┬─────────────┘
                                               │
       ┌───────────────────────┬───────────────┼───────────────┬───────────────────────┐
       ▼                       ▼               ▼               ▼                       ▼
┌──────────────┐       ┌──────────────┐ ┌──────────────┐ ┌──────────────┐       ┌──────────────┐
│  gamedev-2d  │       │  gamedev-3d  │ │gamedev-audio │ │gamedev-asset │       │  gamedev-qa  │
│   -engine    │       │   -engine    │ │    -feel     │ │   -forge     │       │   -release   │
│ Canvas/Pixi/ │       │ Three.js/R3F │ │ Web Audio DSP│ │ Foto/Mockup  │       │ audit-game   │
│ Phaser, AABB │       │ PBR, HDR     │ │ SFX, Juice   │ │ -> PNG+Atlas │       │ pack-release │
└──────┬───────┘       └──────┬───────┘ └──────┬───────┘ └──────┬───────┘       └──────┬───────┘
       └──────────────────────┴────────────────┴────────────────┴──────────────────────┘
```

### Regla de No Duplicación
- **El loop, el FSM, los pools zero-GC y el puente React ↔ Engine** viven en `gamedev-architect`. Los skills 2D y 3D asumen esas invariantes y se concentran en renderizado, cámara, colisiones/física específica de dimensión y ciclo de vida gráfico.
- **El audio procedural y el hit-stop/shake** viven en `gamedev-audio-feel`, integrándose con `realDt` y `simDt` definidos por `gamedev-architect`.
- **La transformación de fotos, paisajes, elementos y mockups** vive en `gamedev-asset-forge`, entregando PNGs con alpha real, `.atlas.json` y referencias ortográficas que consumen `gamedev-2d-engine`, `gamedev-3d-engine` o `gamedev-architect`. *(Roadmap futuro: herramienta visual complementaria en `gamer-factory/tools/asset-workbench/`.)*
- **La verificación estática y el empaquetado** viven en `gamedev-qa-release`, ejecutándose mediante scripts PowerShell determinísticos.

---

## 3. Cómo Evolucionar la Suite

1. **Editar en `gamer-factory/skills/`** (nunca editar directamente las copias instaladas en `~/.gemini/config/skills/`).
2. **Validar** con `gamer-factory/scripts/validate-skills.ps1` para garantizar que:
   - Todo `SKILL.md` mantiene `name === nombre_carpeta` y descripción válida.
   - Ningún `SKILL.md` supera el presupuesto de líneas.
   - Todos los links relativos a `references/`, `scripts/` y `assets/` existen en disco.
   - Todos los scripts `.ps1` parsean sin errores sintácticos.
3. **Reinstalar globalmente** con `gamer-factory/scripts/install-skills.ps1 -Verify`. El instalador reemplaza únicamente los directorios `gamedev-*` gestionados, limpiando archivos obsoletos sin afectar otros skills instalados en tu máquina.
4. **Versionar en Git** dentro de `develop` y mergear a `main` cuando el cambio quede probado en un juego real.
