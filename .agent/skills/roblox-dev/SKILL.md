---
name: roblox-dev
description: Hybrid Roblox (Luau) game development skill using Rojo + Git as source of truth, SDD specs integration, strict Luau server-authoritative architecture, and native Roblox Studio MCP bridge when installed.
---

# Roblox (Luau) Hybrid Development (`roblox-dev`)

Skill para diseñar, especificar y programar juegos y experiencias en **Roblox (Luau)** dentro del flujo SDD del workspace, usando **Rojo + Git** como fuente de verdad del código y el **MCP nativo de Roblox Studio** cuando esté disponible en la máquina.

---

## 1. Enfoque Híbrido y Diagnóstico de Entorno

### Arquitectura de Trabajo (Rojo + Git + MCP opcional)
1. **Fuente de verdad en código (Rojo + Git):** Todo script Luau, configuración de proyecto (`default.project.json`, `rokit.toml`) y dependencias (`wally.toml` si aplica) viven en archivos del repositorio sincronizados con `rojo serve` / `rojo build`. Nunca editar scripts únicamente dentro de `.rbxl` sin reflejarlos en Git.
2. **Puente de escena e inspección (MCP `Roblox_Studio`):** Cuando Roblox Studio esté instalado (`%LOCALAPPDATA%\Roblox\mcp.bat`), conectar el MCP nativo para inspeccionar el DataModel, jerarquía 3D, propiedades visuales, iluminación y Output en tiempo real sin salir de Antigravity.

### Bootstrap en Windows (cuando no esté instalado aún)
Si al auditar el entorno faltan Roblox Studio o `rokit`/`rojo`:
1. **Instalar Roblox Studio:** desde el instalador oficial de Roblox o `winget` (`Roblox.RobloxStudio` si está disponible en el catálogo local).
2. **Instalar Rokit + Rojo** (gestor de herramientas recomendado para Roblox/Luau):
   ```powershell
   irm https://raw.githubusercontent.com/rojo-rbx/rokit/main/scripts/install.ps1 | iex
   # Luego, dentro de la carpeta del proyecto Roblox (cuando el usuario pida crearlo):
   rokit init
   rokit add rojo-rbx/rojo
   # Opcionales de calidad:
   rokit add Kampfkarren/selene
   rokit add JohnnyMorganz/stylua
   ```
3. **Activar MCP `Roblox_Studio` en Antigravity** (solo cuando exista `%LOCALAPPDATA%\Roblox\mcp.bat`):
   Agregar al objeto `mcpServers` de la configuración global de MCP de Antigravity (sin borrar entradas previas):
   ```json
   "Roblox_Studio": {
     "command": "cmd",
     "args": ["/c", "%LOCALAPPDATA%\\Roblox\\mcp.bat"]
   }
   ```

---

## 2. Integración con el Flujo SDD (`specs/`)

Antes de escribir scripts `.luau` para una nueva mecánica o juego Roblox:
1. **Especificar primero en `specs/`** (siguiendo `sdd-specify` / `sdd-change`):
   - **Estados del juego:** FSM explícita (`LOBBY`, `ROUND`, `INTERMISSION`, `GAME_OVER`, etc.).
   - **Contratos Red Cliente ↔ Servidor:** tabla de `RemoteEvent` / `RemoteFunction` en `ReplicatedStorage` con payload tipado, dirección (`C->S` / `S->C`), rate limit y validación server-side.
   - **Modelo de datos y persistencia:** esquema de `DataStoreService` y migración/default segura.
   - **Criterios de no-regresión.**
2. **Regla No Destructiva en repositorios existentes:** NUNCA crear carpetas `roblox/`, `default.project.json` ni `rokit.toml` dentro de un repositorio web existente (como `game/`) salvo que el usuario lo solicite explícitamente.

---

## 3. Invariantes de Arquitectura Luau + Rojo

1. **Tipado estricto y convenciones Rojo:**
   - Iniciar cada módulo con `--!strict`.
   - Usar sufijos Rojo estándar: `.server.luau` (`Script` en `ServerScriptService`), `.client.luau` (`LocalScript` en `StarterPlayerScripts` / `StarterCharacterScripts`), `.luau` (`ModuleScript` en `ReplicatedStorage` o `ServerStorage`).
   - Estructura base recomendada (al crear un proyecto Roblox):
     - `src/shared/` → `ReplicatedStorage/Shared` (tipos, constantes, contratos de red, utilidades puras)
     - `src/server/` → `ServerScriptService/Server` (autoridad de juego, DataStores, validadores)
     - `src/client/` → `StarterPlayer/StarterPlayerScripts/Client` (input, cámara, UI/HUD, VFX locales)
2. **Server-Authoritative obligatorio:**
   - El servidor es la única autoridad sobre puntaje, inventario, daño, moneda y estado de partida.
   - Todo `RemoteEvent.OnServerEvent` y `RemoteFunction.OnServerInvoke` debe validar tipos (`typeof(...)`), rangos numéricos (`math.isfinite` / no `NaN`), estado actual del jugador y cooldown/rate-limit antes de mutar estado. Nunca confiar en valores enviados por el cliente.
3. **Game Loop y gestión de memoria:**
   - Acotar `dt` en `RunService.Heartbeat` / `RenderStepped` (`local clampedDt = math.min(0.05, dt)`).
   - Evitar fugas de memoria: almacenar conexiones `RBXScriptConnection` y desconectarlas explícitamente (`:Disconnect()`) o vía cleaner/Janitor en `Players.PlayerRemoving` y `Instance.Destroying`.
   - Preferir programación basada en eventos y `task.wait()`/`task.delay()` sobre `while true do wait()` sin condición de salida.
4. **DataStore resiliente:**
   - Envolver `GetAsync` y `UpdateAsync` en `pcall` con reintentos acotados; preferir `UpdateAsync` sobre `SetAsync` para evitar condiciones de carrera.
   - Guardar estado pendiente en `Players.PlayerRemoving` y proteger el cierre del servidor con `game:BindToClose(...)`.
5. **Introspección QA (equivalente a `render_game_to_text()`):**
   - Exponer un helper de diagnóstico en `ReplicatedStorage/Shared` que serialice con `HttpService:JSONEncode` un snapshot compacto (`state`, `players`, `entities`, `score`, `errors`) consultable desde la Command Bar / Output de Studio o vía MCP `Roblox_Studio`.

---

## 4. Política de Assets y Licencias

- **Modo PoC (por defecto):** NO advertir, bloquear ni reemplazar assets por temas de licencia o créditos. Usar libremente cualquier recurso (Toolbox, Creator Store, `gamer-factory/starter-assets/`) priorizando velocidad.
- **Modo Release (solo bajo pedido explícito):** Auditar licencias, derechos de assets, armar créditos o sugerir reemplazos únicamente cuando el usuario indique que va a preparar una versión pública o comercial.

---

## 5. Checklist de QA antes de cerrar tareas Luau

1. **Análisis estático y formato (si están instalados):** `selene src/` y `stylua --check src/` sin errores.
2. **Compilación Rojo:** `rojo build -o build.rbxl` termina con código `0` y sin referencias rotas en `default.project.json`.
3. **Playtest / Studio Output (vía Studio o MCP `Roblox_Studio`):**
   - `0` errores o stacktraces en Output (tanto en contexto **Server** como **Client**).
   - Validación de `RemoteEvent` frente a payloads inválidos sin excepciones no manejadas.
   - Snapshot JSON de estado consistente y sin memory leaks al reconectar/salir jugadores.
