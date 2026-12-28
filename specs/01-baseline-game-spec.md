# Spec 01 — Baseline Game Spec (Estado *As-Is*)

> **Propósito:** Documentación por ingeniería inversa del estado actual (*as-is*) del juego **88 MPH: Flux Chase** en `game/`, sin modificaciones al código fuente. Sirve como línea base de referencia para futuras iteraciones SDD y verificaciones de no-regresión.

---

## 1. Stack y Arquitectura Actual

### 1.1 Monorepo y Ubicación
- **Raíz del repositorio:** `d:\Repo\volveralfuturo` (`back-to-the-flux`).
- **Directorios principales:**
  - `game/` — Código fuente, assets públicos, configuración Vite/TypeScript y bundle `dist/`.
  - `gamer-factory/` — Suite modular local de skills GameDev y scripts PowerShell de soporte.
  - `_assets/` — Insumos originales de diseño (SVGs, JPEGs, `.mid`, packs de flota).
  - `.agent/` — Workflows locales (`.agent/workflows/new-game-slice.md`) y skills instalados (`.agent/skills/`).
  - `specs/` — Especificaciones SDD del proyecto.

### 1.2 Stack Tecnológico (`game/package.json`, `game/tsconfig.json`, `game/vite.config.ts`)
- **Bundler / Dev Server:** Vite `^5.4.0` con `base: './'` y `server.watch.usePolling: true`.
- **Lenguaje:** TypeScript `^5.4.5` (`target: ES2022`, `module: ESNext`, `moduleResolution: bundler`, `strict: true`, `noImplicitAny: true`, `noUnusedLocals: true`, `noUnusedParameters: true`, `noFallthroughCasesInSwitch: true`).
- **Motor 3D y Postprocesado:** Three.js `0.160.0` (`@types/three: 0.160.0`), usando `EffectComposer`, `RenderPass`, `UnrealBloomPass`, `ShaderPass` (`FilmShader`), `OutputPass`, `OrbitControls` y `PMREMGenerator`.
- **Overlay 2D / UI:** HTML/CSS nativo + Canvas 2D (`#hudfx`) + `lil-gui` `0.19.2` (calibrador en vivo).
- **Audio:** Web Audio API procedural DSP (`AudioContext`) + reproducción de clips `.mp3` / `.ogg` en el minijuego *Wild Gunman*.
- **Tipografías:** Google Fonts (`Inter`, `JetBrains Mono`) en `game/index.html` y fuentes locales TTF (`Homestead`, `HomesteadInline`) cargadas vía `FontFace` para *Wild Gunman*.
- **Scripts disponibles (`game/package.json`):** `dev` (`vite`), `build` (`tsc --noEmit && vite build`), `preview` (`vite preview`), `typecheck` (`tsc --noEmit`). No existe script `test`.

### 1.3 Entry Points y Mapa de Archivos Clave
Flujo de arranque: `game/index.html` → `game/src/main.ts` → `init()` en `game/src/core/boot.ts`.

| Capa / Carpeta | Archivos clave | Responsabilidad |
|---|---|---|
| **Entry & HTML** | `game/index.html`, `game/src/main.ts` | Estructura DOM (`#gl`, `#hudfx`, HUD, menú, pausa, `arcadeHud`, `showcaseBar`, `boot`), limpieza de SW/caches al inicio y llamada a `init()`. |
| **Config / Lore** | `src/config/lore.config.ts`, `src/config/cosmicImpulse.config.ts` | Centraliza 100% de textos visibles, 6 eras (`ERAS`), 4 actos de intro, textos de *Cafe 80's / Wild Gunman*, y tabla de balanceo de 6 niveles de `CosmicImpulseTier`. |
| **Core** | `src/core/boot.ts`, `loop.ts`, `state.ts`, `params.ts`, `quality.ts`, `store.ts`, `math.ts` | Bootstrap, loop `requestAnimationFrame`, estado global `G`, FSM `MODE`, presets de calidad (`alta`/`media`/`baja`) y escalado adaptativo, wrapper `localStorage` (`Store`). |
| **Simulación** | `src/sim/gameCycle.ts`, `interceptor.ts`, `drivetrain.ts`, `lock.ts`, `camera.ts`, `input.ts` | Ciclo de partida, IA/movimiento y captura/escape del interceptor, transmisión de 5 marchas, dwell-lock y colisiones en espacio de pantalla, cámara de referencia fija (`gameCam`), input pointer/touch/teclado. |
| **Modelos 3D** | `src/models/interceptor.ts`, `items.ts`, `locomotive.ts` | Builders procedurales Three.js del interceptor, pools de ítems/hazards (`cellPool`, `aeroBoardPool`, `newspaperPool`, `dronePool`, `inverterPool`, `almanacPool`) y Locomotora Cronal V-19. |
| **Render** | `src/render/renderer.ts`, `world.ts`, `palette.ts`, `lights.ts`, `vfx.ts`, `cosmos.ts`, `textures.ts`, `mergeStatic.ts`, `landscapes/*.ts` | WebGLRenderer + Composer HDR, cielo/backdrop/escenarios por era (`western1885`, `hillValley1985`, `hillValley2015`, `flyingFleet2015`), presupuesto constante de 5 luces (3 escena + 2 vehículo), partículas GPU (`glow`, `smoke`, `flares`, `lightning`, lluvia, `rifts`, `wakes`). |
| **Audio** | `src/audio/engine.ts` | Grafo DSP persistente (`AudioFX`): motor V6 por RPM/carga/MPH, lluvia/ambiente, música synthwave en `trainBonus`, fanfarria de periódico derivada de MIDI y SFX procedurales. |
| **UI** | `src/ui/hud.ts`, `hudStore.ts`, `hydrate.ts`, `intro.ts`, `showcase.ts`, `gui.ts` | Actualización HUD anti-thrash (`domCache`), dibujo 2D en `#hudfx` (`drawOverlay`), intro cinemática en 4 actos, visor secreto Go-Ku 3D Studio y panel `lil-gui`. |
| **Cafe 80's Arcade** | `src/arcade/cafeArcadeController.ts`, `cafe80sScene.ts`, `marty3d.ts`, `wildGunmanSim.ts`, `wildGunmanAssets.ts` | Escena 3D indoor del Cafe 80's (2015), navegación de Marty 3D, zoom a cabina arcade y simulación completa de *Wild Gunman* renderizada sobre textura CRT 2D `800×480`. |
| **Estilos & Public** | `src/styles/main.css`, `game/public/assets/...`, `game/public/sw.js`, `web.config` | Estilos glassmorphic del HUD, assets PNG/MP3/OGG/TTF y configuración IIS/SW. |

---

## 2. Concepto, Mecánicas y Controles

### 2.1 Modo Principal: *88 MPH: Flux Chase*
- **Premisa:** Persecución arcade en 3D a través de un corredor urbano/histórico donde el jugador debe interceptar un vehículo temporal (*interceptor*) antes de que alcance el umbral `THRESHOLD = 88` MPH y rompa el continuo espacio-temporal.
- **Transmisión y física del interceptor (`sim/drivetrain.ts`, `sim/interceptor.ts`):**
  - Transmisión simulada de **5 marchas** (`GEARS = [0, 260, 150, 106, 80, 64]`, `GEAR_K = [0, 1.25, 1.12, 1.0, 0.9, 0.8]`) con RPM, cambios (`shift`), `load`, inclinación (`bank`), guiñada (`yawRate`) y contención dentro del corredor (`getCorridorHalfWidth` proyectado contra `gameCam`).
  - Navega por waypoints (`newWaypoint`), evade cuando entra en mira (`evadeT`) y mantiene un historial circular de posiciones (`car.hist` reutilizando `_histPool` de 80 vectores) para generar estelas de fuego gemelas al escapar.
- **Dwell-Lock y Captura (`sim/lock.ts`, `sim/interceptor.ts`):**
  - El jugador guía una retícula 2D sobre el viewport para fijar blanco (*dwell-lock*):
    - **Interceptor:** `PARAMS.lockTime = 0.38` s.
    - **Power-ups (`cell`, `aero`):** `0.20` s.
    - **Periódicos (`newspaper`):** `0.22` s.
  - **Fórmula de captura:** `(150 + floor((88 - mph) * 12) + (mph >= 75 ? 500 : 0)) * combo`, duplicado si `G.superBoiler.timeLeft > 0 && G.superBoiler.tier >= 3`.
  - Cada captura incrementa `G.catches`, sube `G.combo` (hasta `×8`), reubica la retícula al lado opuesto (`relocateReticleOpposite`), e incrementa `G.stab`. Cada **3 capturas** (`G.stab >= 3`), tras `jumpTimer = 0.55` s, ejecuta `eraJump()`, avanzando de era y desbloqueándola en `unlocked`.
- **Eras temporales (`LORE_CONFIG.eras`):** 6 eras (`1885`, `1955_night`, `1955_storm`, `1985_plaza`, `2015_neon`, `2026_horizon`). La era base es `2026_horizon` y por defecto inician desbloqueadas `2026_horizon`, `1885`, `1985_plaza` y `2015_neon`.
- **Condición de derrota / Escape:**
  - Si el interceptor alcanza `88` MPH pasa a `phase = 'escape'`, dispara estelas de fuego gemelas (`startWake`), deja una grieta (`rifts.spawn`), descuenta `1` vida (`G.lives`, máximo `3`) y reinicia `G.combo = 1`.
  - Cuando `G.lives <= 0`, tras `endTimer = 1.8` s llama a `endGame()`, transiciona a `MODE.OVER` y persiste `best` en `localStorage`.
- **Grietas, Power-ups, Hazards y *Cosmic Impulse*:**
  - **Grietas (`rifts`):** Mantener la retícula sobre una grieta carga `G.riftCharge` (`dt * 0.5 * PARAMS.riftRate`); al llegar a `1`, recupera `1` vida (si `lives < maxLives`) o otorga `350 * combo` puntos.
  - **Power-ups:** `cell` (combustible/bono) y `aero` (activa `slowMo`, escala temporal `ts = 0.4`).
  - **Hazards (activos desde `G.catches >= 3`, hasta 3 simultáneos según capturas):**
    - `drones`: inducen `G.interference` (jitter de ruido Perlin/1D sobre la retícula).
    - `inverters`: inducen `G.inversion` (invierten ejes X/Y del puntero respecto al viewport).
    - `almanacs`: inducen `G.paradoxDelay` (retardo de 14 ticks en ring buffer de 32 muestras sobre la retícula).
  - **Detección de colisiones:** Proyección 3D→2D (`toScreen` en `sim/camera.ts`). Los hazards usan distancia punto-a-segmento (`distToSegment` entre `retPrev` y `ret`) para evitar tunneling en movimientos rápidos; los lock targets y rifts usan distancia radial escalada por `vpScale`.
  - **Cosmic Impulse (`G.trainBonus` + `superBoiler`):** Se activa al reunir `NEWSPAPERS_REQUIRED = 3` periódicos o por disparador aleatorio (`randomBonusTimer`) tras `G.catches >= 2`. Aparece la Locomotora Cronal V-19 y el jugador debe interceptar anillos en 3 fases (amarillo, naranja, rojo) acumulando `overdrive`, `credits` y activando el buff `superBoiler` (tiers 1–3).

### 2.2 Modos Secundarios Integrados
- **Cafe 80's · Wild Gunman (`MODE.ARCADE`):** Accesible desde el botón `#arcadeBtn` del menú. Escena 3D del Cafe 80's (2015) donde Marty 3D camina con colisión contra mobiliario (`resolveCollisions`), puede acercarse a la cabina (`APPROACH_ZOOM` → `CABINET`) y jugar *Wild Gunman* (`GAME A` 1 outlaw / `GAME B` 2 outlaws, 8 rondas, 3 vidas, 5 oponentes: Billy, Bob, Sheffer, Mark, Randy) con CRT renderizado sobre Canvas 2D `800×480` como textura Three.js.
- **Secret Go-Ku 3D Studio (`MODE.SHOWCASE`):** Activado al tipear la secuencia `goku`. Activa `OrbitControls`, 5 presets de estudio (`blanco`, `dia`, `tarde`, `amanecer`, `noche`), selector de color liso, auto-giro y animación de carga 88 MPH.

### 2.3 Controles Soportados (`sim/input.ts`)
- **Pointer / Mouse:** Posición directa de cursor para retícula; clic en `#bootBtn`, menú, HUD, drawer de eras y en Arcade para caminar/disparar.
- **Touch:** Control relativo con `setPointerCapture`, aceleración por velocidad de arrastre y sensibilidad configurable (`PARAMS.touchSensitivity = 1.45`).
- **Teclado:**
  - `Space` / `Enter`: iniciar desde `BOOT`, saltar `INTRO`, iniciar/reintentar desde `TITLE`/`OVER`.
  - `Esc` / `P`: pausar o reanudar (`PLAYING` ↔ `PAUSED`).
  - `M`: mutear / desmutear audio (`AudioFX.toggleMute()`).
  - `F3`: alternar overlay técnico de telemetría (`#dbg`).
  - `WASD` / Flechas: tracked en `G.keys` (usado en modos de navegación/rotación).
  - `R` en `SHOWCASE`: resetear cámara; `Esc` en `SHOWCASE`: salir.
  - Secuencia `goku`: toggle de `MODE.SHOWCASE`.
- **Eventos de ventana:** `visibilitychange` y `blur` auto-pausan la partida y el arcade, y liberan el estado touch/teclas.

---

## 3. Renderizado y Game Loop

### 3.1 Canvas, WebGL y Pipeline HDR (`render/renderer.ts`)
- **Canvas WebGL (`#gl`):** `THREE.WebGLRenderer({ canvas, antialias: false, powerPreference: 'high-performance', stencil: false })`, `outputColorSpace = THREE.SRGBColorSpace`, `toneMapping = THREE.ACESFilmicToneMapping`, `PCFSoftShadowMap`.
- **Pipeline de postprocesado (`EffectComposer`):**
  1. `WebGLRenderTarget` `THREE.HalfFloatType` (MSAA: `2` muestras en calidad `alta` sobre WebGL2, `0` en `media`/`baja`).
  2. `RenderPass(scene, camera)`
  3. `UnrealBloomPass` a media resolución (`floor(W * DPR * 0.5) × floor(H * DPR * 0.5)`)
  4. `ShaderPass(FilmShader)` (aberración cromática radial, color grade por era `uGrade`, viñeta, film grain animado por `uTime`)
  5. `OutputPass`
  - En calidad `baja` (`viewport.useComposer = false`), omite `EffectComposer` y renderiza directo con `renderer.render(scene, camera)`.
- **Canvas 2D Overlay (`#hudfx`):** Dibuja retícula subjetiva, ghost reticle durante `paradoxDelay`, arcos de progreso de dwell-lock, estela de jump-relocation, popups 3D proyectados, hitboxes si `PARAMS.showHitboxes` y joystick virtual en `ARCADE`.

### 3.2 Resolución, `devicePixelRatio` y Escalado Adaptativo (`core/quality.ts`, `core/loop.ts`)
- **Cálculo de DPR:** `DPR = Math.max(0.75, Math.min(window.devicePixelRatio || 1, viewport.maxDpr) * viewport.dprScale)`.
  - `maxDpr`: `1.5` (`alta`), `1.25` (`media`), `1.0` (`baja`).
  - `fxDpr` para `#hudfx`: `1` en `baja`, `min(devicePixelRatio || 1, maxDpr)` en `media`/`alta`, aplicado vía `fxc.setTransform(fxDpr, 0, 0, fxDpr, 0, 0)`.
- **Escalado dinámico (`PARAMS.adaptive` en `PLAYING`):** Evalúa FPS cada `1.5` s:
  - Si `fps < 48`: primero baja `composer.renderTarget1.samples` a `0`; si ya está en `0`, reduce `viewport.dprScale` en `-0.15` hasta un mínimo de `0.55` y llama a `resize()`.
  - Si `fps > 57` y `viewport.dprScale < 1`: incrementa `viewport.dprScale` en `+0.1` hasta `1.0` y llama a `resize()`.
- **Cámara de referencia (`gameCam`):** Separada de `camera` para proyectar límites jugables sin heredar shake ni parallax (`FOV = 50` landscape, `62` portrait en `W < H`).

### 3.3 Game Loop y `deltaTime` (`core/loop.ts`)
- Ejecución continua con `requestAnimationFrame(frame)`.
- **Clamping de `deltaTime`:** `const dt = last ? Math.min(0.05, now - last) : 0.016;` (tope duro de `50 ms`).
- **Secuencia por frame:**
  1. `step(dt)`: actualiza `G.t`, decaimiento de `trauma` y `flashA`, `tickToast(dt)`, despacho por `G.mode`, actualización de vehículo/cámara/tormentas/partículas GPU/paleta/paisaje/lluvia/retícula. En `SHOWCASE` y `ARCADE` retorna temprano tras actualizar luces, `glow`, lluvia y ambiente.
  2. `updateHUD()`: sincroniza DOM solo en modos `PLAYING`, `TITLE`, `OVER`, `PAUSED`, usando `domCache` (`ui/hudStore.ts`) para evitar writes redundantes al DOM.
  3. `render()`: actualiza `sky.position`, `uScale` de partículas, `uTime` de `FilmShader`, ejecuta `composer.render()` o `renderer.render()` y luego `drawOverlay()`.
  4. Control adaptativo de calidad y actualización de `#dbg` si `G.debug` está activo.
- **`hitStop`:** Reduce el `dt` simulado a `rawDt * 0.04` mientras dura el freeze-frame.

---

## 4. Estados y Entidades

### 4.1 Máquinas de Estados (FSM)
- **FSM principal (`MODE` en `src/core/state.ts`):**
  - `BOOT` → `INTRO` → `TITLE` ↔ `PLAYING` ↔ `PAUSED` → `OVER` (con transiciones hacia/desde `ARCADE` y `SHOWCASE`).
  - `setMode(m, canvasEl)` centraliza `G.mode`, clases en `document.body` (`cine`, `showcase`, `arcade`), visibilidad de modales (`#intro`, `#menu`, `#pause`, `#showcaseBar`, `#arcadeHud`), atenuación del HUD (`dim`) y cursor del canvas.
- **Sub-FSM del Interceptor (`CarPhase`):** `'idle' | 'run' | 'escape' | 'captured'`.
- **Sub-FSM de Cafe 80's (`ArcadeSubState`):** `'WALK' | 'APPROACH_ZOOM' | 'CABINET' | 'RETREAT_ZOOM'`.
- **Sub-FSM de Wild Gunman (`WgScreenState` / `OutlawState`):**
  - Pantallas: `'ATTRACT' | 'READY' | 'DUEL' | 'ROUND_RESULT' | 'SERIES_OVER'`.
  - Pistoleros: `'walkLeft' | 'walkRight' | 'stand' | 'unholster' | 'aim' | 'aimWin' | 'fallen'`.

### 4.2 Entidades Principales y Persistencia
- **Estado global (`G: GameState`):** puntaje, `best`, `lives`, `catches`, `combo`/`maxCombo`, `stab`, `era`/`prevEra`/`homeEra`, timers de buffs/hazards (`slowMo`, `interference`, `inversion`, `paradoxDelay`, `hitStop`), `trauma`, `flashA`, `riftCharge`, estado de retícula y `lock`, estado de `trainBonus`, `superBoiler`, `intro` y arrays de entidades activas.
- **Entidades activas y pools (`models/items.ts`, `render/vfx.ts`):**
  - `car` (`CarState`) + `vehicle` (mesh 3D).
  - `G.trainBonus` (`TrainBonusState`) + `loco` (Locomotora Cronal V-19) + anillos cósmicos (`cosmos`).
  - `G.powerups` (`cellPool`, `aeroBoardPool`).
  - `G.newspaperEntities` (`newspaperPool`).
  - `G.drones` (`dronePool`), `G.inverters` (`inverterPool`), `G.almanacs` (`almanacPool`).
  - `rifts` (grietas espacio-temporales), `wakes` (estelas gemelas de fuego), `G.popups` (textos flotantes 2D).
  - Sistemas de partículas GPU por `Float32Array` preasignados (`Particles`: `glow`, `smoke`), `flares`, `lightning`, lluvia (`rainLight`).
- **Persistencia (`src/core/store.ts`):** `localStorage` bajo prefijo `LORE_CONFIG.storagePrefix` para `best`, `unlocked`, `homeEra`, `quality`, `holomaxMode`, `touchSensitivity`, `muted`, y récord de *Wild Gunman*.

---

## 5. Audio, Assets y Game Feel

### 5.1 Audio (`src/audio/engine.ts` y `src/arcade/wildGunmanAssets.ts`)
- **Síntesis Web Audio API (`AudioFX`):**
  - Cadena master con `DynamicsCompressorNode`, `GainNode` master, `ConvolverNode` estéreo de impulso sintético y `StereoPannerNode`.
  - **Motor V6 dinámico:** 3 osciladores (`o1`, `o2`, `o3`) modulados por `rpm`, `load`, `mph` y `ts` (`slowMo`), más zumbido de flujo (`wh` con LFO) y ruido de viento filtrado (`wbp`).
  - **Ambiente:** lluvia y zumbido urbano procedural ajustado por intensidad de era.
  - **Música de *Cosmic Impulse*:** Secuenciador synthwave de 4 compases (`Dm -> Bb -> F -> C`) ejecutado vía `window.setInterval(tickBonusMusic, 25)` con lookahead Web Audio.
  - **Fanfarria de periódico:** Notas `NEWSPAPER_MIDI_NOTES` extraídas de `_assets/Volver_Al_Futuro_Sms-notification_sound-1485439.mid`.
  - **SFX de juego:** UI, ticks de lock, captura por combo, escape 88 MPH, absorción de grieta, power-up, impacto de hazard, salto de era, game over.
- **Audio de *Wild Gunman* (`public/assets/wild-gunman/`):** 15 archivos `.mp3` (`title`, `prepare-to-play`, `one-outlaw-intro`, `two-outlaws-intro`, `fire`, `shoot`, `foul`, `you-won`, `you-lost`, `game-over`, etc.) + `click.ogg`.

### 5.2 Assets Visuales y Modelos
- **3D procedural:** Interceptor, Locomotora Cronal V-19, power-ups, hazards, Marty 3D, mobiliario de Cafe 80's y 4 módulos de paisaje por era (`western1885`, `hillValley1985`, `hillValley2015`, `flyingFleet2015`).
- **Texturas externas en `game/public/assets/`:**
  - `hill-valley-2015/`: 5 PNGs (`holomax-vortex.png`, `horizon-2015.png`, `jaws19-shark.png`, `jaws19-shark-flash.png`, `skyway-beacon.png`).
  - `wild-gunman/picture/`: ~49 PNGs (fondos, título, fuego, 5 pistoleros con frames de caminata, desenfunde, disparo y caída).
  - `wild-gunman/font/`: `homestead.ttf` y `homestead-inline.ttf`.

### 5.3 Game Feel ("Juice")
- `hitStop` (congelamiento temporal al 4% en captura/escape).
- Screen shake cuadrático basado en `trauma` (`G.trauma * G.trauma * PARAMS.shake`), respetando `prefers-reduced-motion`.
- `flash()` de pantalla, `G.fovKick` dinámico en cámara, slow-motion (`ts = 0.4`) acoplado al pitch del motor y VFX, estelas de fuego gemelas (`startWake`), rayos procedurales con `setSkyFlash` y `pulseLight` de decaimiento exponencial.

---

## 6. Gaps Técnicos Detectados

1. **Sin hook de introspección `window.render_game_to_text()`:** No existe ningún endpoint en `window` para leer de forma determinista y estructurada el estado de la FSM, jugador, entidades, puntaje y errores desde Playwright o tests E2E.
2. **Ausencia total de tests automatizados:** No hay tests unitarios (p. ej. para `drivetrain`, `cosmicImpulse.config`, `wildGunmanSim`) ni pruebas E2E de navegador en `game/package.json`.
3. **Módulos de simulación y UI con alta densidad / tamaño monolítico:**
   - `src/sim/interceptor.ts` (1629 líneas) concentra waypoints, spawns, colisiones/efectos de hazards, captura/escape, saltos de era y toda la lógica de *Cosmic Impulse*.
   - `src/arcade/wildGunmanSim.ts` (899 líneas), `src/ui/hud.ts` (883 líneas) y `src/arcade/cafeArcadeController.ts` (825 líneas) también mezclan lógica de estado con dibujo Canvas/DOM.
4. **Acoplamiento entre simulación y presentación/DOM:** Módulos de `sim/` (`interceptor.ts`, `lock.ts`, `gameCycle.ts`) y `core/state.ts` (`setMode`) invocan directamente `updateHUD()`, `$()`, `AudioFX`, `showToast()` y manipulan clases DOM en lugar de emitir eventos o publicar estado hacia un adaptador de UI/Audio.
5. **Documentación desactualizada respecto a assets y modos reales:** `game/README.md` y `ADR-0007` describen "zero external asset dependencies" / "zero audio files", lo cual dejó de cumplirse tras incorporar `public/assets/hill-valley-2015/` y `public/assets/wild-gunman/` (PNGs, MP3s, OGG y TTFs). Además `game/README.md` no documenta `MODE.ARCADE` ni `MODE.SHOWCASE`.
6. **Sin lifecycle explícito de teardown ni recuperación de contexto WebGL:** `boot.ts` y `input.ts` registran listeners globales y `startLoop()` inicia un `requestAnimationFrame` infinito sin API de `destroy()`/`dispose()`, ni manejo de eventos `webglcontextlost` / `webglcontextrestored`.
7. **Asignaciones puntuales de memoria en escape:** `buildSideTrail()` (`src/sim/interceptor.ts`) instancia `new THREE.Vector3` dentro del array devuelto cada vez que el interceptor escapa (fuera del hot-loop por frame, aunque mejorable con buffer reutilizable).
8. **Dependencia de red para tipografías y SW residual:** `game/index.html` carga `Inter` y `JetBrains Mono` desde `fonts.googleapis.com` (sin fallback local empaquetado), y ejecuta un script inline para desregistrar Service Workers mientras `game/public/sw.js` sigue distribuyéndose en `public/`.

---

## 7. Criterios de No-Regresión

Cualquier cambio futuro en el código del juego debe preservar intactos los siguientes comportamientos verificables:

1. **Compilación y empaquetado limpio:** `npm run typecheck` y `npm run build` en `game/` pasan con 0 errores bajo `strict: true` y `vite.config.ts` mantiene `base: './'` (rutas relativas válidas).
2. **Flujo completo de FSM principal:** Arranque en `MODE.BOOT` → transición a `MODE.INTRO` (4 actos o skip con `Space`/`Enter`/`#skipBtn`) → `MODE.TITLE` → `MODE.PLAYING` → `MODE.PAUSED` (`Esc`/`P` o pérdida de foco) → reanudación y `MODE.OVER` al agotar las 3 vidas, con actualización del récord `best` en `localStorage`.
3. **Mecánicas core de persecución 88 MPH:**
   - Aceleración de 5 marchas (`1..5`) hasta `88` MPH y contención dentro del corredor visible respecto a `gameCam`.
   - Dwell-lock sobre interceptor (`0.38` s), power-ups (`0.20` s) y periódicos (`0.22` s) tanto con puntero como con touch relativo.
   - Captura otorga puntaje con fórmula de margen/riesgo/combo (hasta `×8`), reubica la retícula al lado opuesto y cada 3 capturas dispara `eraJump()` desbloqueando nuevas eras.
   - Escape a `88` MPH descuenta 1 vida, resetea combo, genera estelas de fuego gemelas y grieta absorbible (`G.riftCharge`).
4. **Hazards y *Cosmic Impulse*:** Drones (`interference`), inversores (`inversion`) y almanaques (`paradoxDelay`) aplican y revierten correctamente sus efectos sobre la retícula; reunir 3 periódicos o el disparo aleatorio activa `trainBonus` con la Locomotora Cronal V-19, 3 fases de anillos y buff `superBoiler` (tiers 1–3).
5. **Modo Cafe 80's · Wild Gunman (`MODE.ARCADE`):** Acceso desde `#arcadeBtn`, caminata de Marty 3D con colisión, transición fluida `WALK` → `APPROACH_ZOOM` → `CABINET` → `RETREAT_ZOOM`, juego completo de *Wild Gunman* en el CRT y salida limpia a `TITLE` sin alterar el estado ni la iluminación de *88 MPH*.
6. **Modo Secreto Go-Ku 3D Studio (`MODE.SHOWCASE`):** Activación por secuencia `goku`, funcionamiento de `OrbitControls`, los 5 presets de fondo, carga 88 MPH y restauración completa de escena/cámara al salir con `Esc` o botón Salir.
7. **HUD, Audio y Calidad Adaptativa:** HUD sin parpadeo ni Thrashing DOM, toggle de mute (`M` / `#muteBtn`) y desbloqueo de audio por gesto, overlay `F3` operativo, selector de eras y presets de calidad (`alta`/`media`/`baja`) con ajuste adaptativo de DPR/MSAA sin congelamientos.
8. **Integridad de render y consola:** 0 errores de consola JS, 0 errores WebGL/shader y canvas `#gl` + `#hudfx` activos y responsivos ante eventos `resize`.
