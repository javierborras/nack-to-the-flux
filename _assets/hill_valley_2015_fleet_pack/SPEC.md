# Especificación Técnica — Flota de Vehículos Voladores (Hill Valley 2015)

## 1. Contenido del Paquete
- `svg/`: 9 modelos vectoriales normalizados (5 base + 4 extras extraídos del clip de referencia).
- `manifest.json`: Catálogo máquina-legible con rutas, paletas, perfiles físicos y carriles parallax.
- `types/flying-traffic.ts`: Interfaces TypeScript listas para adaptar al proyecto destino.
- `preview.html`: Visor offline para inspeccionar los 9 modelos, alternar capas (`#hover-glow`, `#thrusters`), probar espejado horizontal y verificar proporciones.

## 2. Directivas de Inspección Previa para el Agente de IA
Antes de integrar o modificar código en el repositorio destino:
1. Auditar el motor y el bucle principal (`requestAnimationFrame`, `update(dt)`, `draw(ctx)`).
2. Detectar la convención de assets (`public/`, `src/assets/` o imports estáticos de Vite).
3. Verificar resolución lógica vs. física (`window.devicePixelRatio`).
4. Respetar el orden Z de la escena: `Fondo -> FAR -> Escenario -> MID -> Jugable -> NEAR -> HUD`.

## 3. Contrato Estructural SVG (Aplicado a los 9 archivos)
- `viewBox="0 0 360 180"` (relación 2:1).
- Pivote geométrico centrado en `(180, 90)`.
- Orientación nativa hacia la izquierda (`dir = -1`) y sin textos asimétricos para espejado limpio (`ctx.scale(-1, 1)`).
- Capas obligatorias por `id`:
  1. `<g id="hover-glow">`: halo inferior desenfocado (desactivar en carril `FAR`).
  2. `<g id="chassis">`: carrocería opaca, vidrios y estructura.
  3. `<g id="thrusters">`: faros, luces traseras, balizas y anillos emisivos para render aditivo (`lighter`).

## 4. Catálogo Completo (5 Base + Extras)
| Archivo | Modelo | Grupo | Velocidad | Carriles |
| :--- | :--- | :--- | :--- | :--- |
| `01_deportivo_cupe_rojo_negro.svg` | Deportivo cupé de perfil bajo | Core | 1.40x | MID, NEAR |
| `02_furgoneta_aerea_petroleo.svg` | Furgoneta aérea utilitaria | Core | 0.75x | FAR, MID |
| `03_sedan_monolitico_plateado.svg` | Sedán monolítico en cuña | Core | 1.15x | FAR, MID, NEAR |
| `04_microcoche_capsula_naranja.svg` | Microcoche cápsula urbano | Core | 1.00x | FAR, MID |
| `05_clasico_hover_rosa_dorado.svg` | Clásico Hover-Converted | Core | 0.90x | MID, NEAR |
| `06_descapotable_deportivo_rojo.svg` | Descapotable deportivo rojo con alerón | Extra | 1.35x | MID, NEAR |
| `07_cupe_blanco_aerodinamico.svg` | Cupé blanco aerodinámico | Extra | 1.20x | FAR, MID, NEAR |
| `08_furgon_negro_angular.svg` | Furgón negro angular | Extra | 0.72x | FAR, MID |
| `09_scooter_futurista_blanco.svg` | Moto / scooter futurista blanca | Extra | 1.55x | MID, NEAR |

## 5. Pipeline de Renderizado (Canvas 2D / 60 FPS)
1. Pre-rasterizar cada SVG al iniciar en `VehicleSpriteCache` a escala `Math.min(devicePixelRatio, 2)` separando `glowCanvas`, `chassisCanvas` y `emissiveCanvas`.
2. Usar Object Pooling para evitar GC stalls con 15-25 vehículos simultáneos.
3. En cada `draw(ctx)`:
   - `ctx.save()`, `translate(x, y)`, `scale(vx > 0 ? -1 : 1, 1)`, `rotate(pitchRad)`, `scale(scale, scale)`.
   - Dibujar `glowCanvas` (solo si el carril habilita `allowHoverGlow`).
   - Dibujar `chassisCanvas` en modo `source-over`.
   - Dibujar `emissiveCanvas` en modo `lighter` con `globalAlpha = 0.65 + 0.35 * Math.sin(t * 6 + phase)`.
   - `ctx.restore()`.
4. Limitar `dt = Math.min(rawDt, 0.1)` y clampar `pitchRad` a `[-0.021, 0.021]` rad (±1.2°).
