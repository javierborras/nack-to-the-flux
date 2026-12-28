---
name: web-game-qa
description: Protocolo de QA visual y funcional para videojuegos HTML5/WebGL usando window.render_game_to_text(), Playwright o navegador integrado, verificación de 0 errores de consola, envío de inputs y chequeo de regresión de canvas.
---

# Web Game Visual & Functional QA (`web-game-qa`)

Skill obligatorio de verificación para cualquier cambio futuro sobre videojuegos HTML5/WebGL en este repositorio. Su objetivo es asegurar **0 regresiones visuales y funcionales** combinando telemetría determinista en texto (`window.render_game_to_text()`) con inspección real en navegador.

---

## 1. Contrato Obligatorio: `window.render_game_to_text()`

El juego **debe exponer** en el objeto global `window` la función `render_game_to_text(): string`, que retorne un **JSON compacto** serializado (`JSON.stringify(...)`) con el estado observable en el frame actual.

### Estructura mínima requerida

```json
{
  "state": "PLAYING",
  "player": {
    "x": 640,
    "y": 360,
    "lives": 3,
    "maxLives": 3,
    "combo": 2,
    "inputMode": "pointer",
    "effects": {
      "slowMo": 0,
      "interference": 0,
      "inversion": 0,
      "paradoxDelay": 0
    }
  },
  "entities": {
    "car": { "active": true, "phase": "run", "mph": 64.2, "gear": 3, "x": 1.2, "y": 4.5, "z": -18.0 },
    "counts": { "powerups": 1, "newspapers": 0, "drones": 1, "inverters": 0, "almanacs": 0, "rifts": 1 },
    "trainBonus": { "active": false, "phase": 1, "timeLeft": 0 }
  },
  "score": {
    "current": 1250,
    "best": 4800,
    "catches": 4,
    "era": "2026_horizon",
    "stab": 1
  },
  "errors": []
}
```

### Reglas del contrato

1. **`state`**: debe reflejar el estado normalizado de la FSM (`BOOT`, `MENU`, `PLAYING`, `PAUSED`, `GAME_OVER`, o los modos equivalentes propios del proyecto, p. ej. `INTRO`, `TITLE`, `OVER`, `ARCADE`, `SHOWCASE`). Si la FSM interna usa `TITLE` / `OVER`, exponer el valor canónico (`MENU` / `GAME_OVER`) o incluir ambos (`state` + `rawMode`).
2. **`player`**: posición actual (retícula/cursor o avatar 3D/2D), estado vital (`lives`, `combo`, flags/timers de buffs o penalizaciones). Todos los valores numéricos deben ser finitos (`Number.isFinite`).
3. **`entities`**: resumen compacto (sin volcar matrices ni arrays gigantes) de las entidades activas, sus posiciones/fases principales y conteos por tipo.
4. **`score`**: puntaje actual, récord, progreso de captura/ronda y era/nivel activo.
5. **`errors`**: arreglo de errores capturados en runtime (`window.onerror`, `unhandledrejection`, `webglcontextlost`, fallos de carga de assets). En condiciones saludables debe ser `[]`.
6. **Rendimiento**: `render_game_to_text()` solo se invoca bajo demanda (desde Playwright o DevTools), no en el hot-loop de `requestAnimationFrame`, para mantener **zero-GC** durante el juego.

---

## 2. Procedimiento Obligatorio de QA al Finalizar Cada Tarea de Código

Al terminar cualquier cambio de código del juego, el agente debe ejecutar este flujo completo antes de dar la tarea por finalizada:

### Paso 1: Checks estáticos previos
- Ejecutar `npm run typecheck` (y `npm run build` si corresponde) dentro de `game/` y verificar salida sin errores.

### Paso 2: Levantar el servidor local
- Iniciar el servidor de desarrollo o preview en `game/` (por ejemplo `npm run dev -- --port 4173` o `npm run preview -- --port 4173`) en segundo plano.
- Confirmar que el puerto responde antes de abrir el navegador.

### Paso 3: Abrir en Playwright o Navegador Integrado
- > **Nota de gobernanza del workspace**: Si se utiliza el navegador interactivo (`browser_subagent`) en lugar de una ejecución Playwright headless autónoma, solicitar primero confirmación explícita al usuario conforme a la regla global del entorno.
- Navegar a la URL local (`http://localhost:4173/`).
- Adjuntar listeners desde el inicio para:
  - `console` (filtrando `error`)
  - `pageerror` (excepciones no capturadas)
  - `requestfailed` / respuestas HTTP `>= 400` (assets faltantes)

### Paso 4: Validar render inicial y estado `BOOT` / `MENU`
- Confirmar que el canvas principal (`#gl`) y el overlay (`#hudfx`) existen, son visibles y tienen `width > 0` y `height > 0`.
- Invocar `await page.evaluate(() => window.render_game_to_text())`, parsear el JSON y validar:
  - `state` válido (`BOOT` o `MENU`).
  - `errors.length === 0`.

### Paso 5: Enviar inputs básicos y verificar respuesta
- Simular interacción real del jugador según el estado actual:
  1. **Arranque (`BOOT` -> `INTRO` -> `MENU` -> `PLAYING`)**: clic en `#bootBtn` o `Space`/`Enter`; saltar intro (`#skipBtn` o `Space`); iniciar partida (`#startBtn` o `Space`).
  2. **Movimiento en `PLAYING`**: enviar eventos `mouse.move` / `pointermove` sobre el canvas hacia distintas coordenadas y mantener brevemente para comprobar actualización de retícula/lock.
  3. **Pausa y Audio**: pulsar `Escape` o `P` -> verificar transición a `PAUSED`; reanudar con `Escape`/`P` o `#resumeBtn`; pulsar `M` -> verificar toggle de audio sin errores.
- Volver a leer `window.render_game_to_text()` tras cada transición y confirmar:
  - Cambio real de `state` (`BOOT` -> `PLAYING` -> `PAUSED` -> `PLAYING`).
  - Cambio real de `player` (coordenadas de retícula actualizadas, valores finitos sin `NaN`).
  - Presencia de entidades activas en `PLAYING` (`car.active === true` tras `roundDelay`).

### Paso 6: Verificación visual del Canvas
- Capturar screenshot del viewport (o comprobar lectura de píxeles no uniformes) para asegurar que el canvas WebGL renderiza la escena 3D y el HUD correctamente (sin pantalla negra, sin WebGL context lost ni desbordamientos de UI).

### Paso 7: Limpieza y reporte
- Detener el servidor local levantado en el Paso 2.
- Reportar en el resumen de la tarea:
  - Cantidad de errores de consola (`0` requerido).
  - Salida clave de `window.render_game_to_text()` antes y después de los inputs.
  - Confirmación visual de canvas activo y sin regresiones.
