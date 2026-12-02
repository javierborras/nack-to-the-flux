# Simulation & Physics Architecture

The simulation layer (`src/sim/`) separates time-scaled gameplay physics from real-time presentation (`realDt` for camera, trauma decay, HUD lock-on progress, and reticle inertia).

## 1. Time Stepping (`src/sim/gameCycle.ts`)

In `updatePlaying(rawDt)`:
- **Hit-stop:** When `G.hitStop > 0`, `G.hitStop` counts down on `rawDt`, while simulation `dt` is scaled to `rawDt * 0.04`.
- **Slow-motion (`Aero-Tabla Neón`):** When `G.slowMo > 0`, `ts = 0.4` (otherwise `1.0`), scaling drivetrain acceleration, waypoint steering, drone pursuit, and train motion via `sdt = dt * ts`.
- **Unscaled systems:** `updateLock(rawDt)`, `updatePlayCamera(dt)`, toast timers, and reticle smoothing always advance on unscaled frame time so player aiming remains crisp.

## 2. 5-Gear Drivetrain & RPM Curve (`src/sim/drivetrain.ts`)

The interceptor uses a 5-gear torque/RPM model:

- `GEARS = [0, 260, 150, 106, 80, 64]`
- `GEAR_K = [0, 1.25, 1.12, 1.0, 0.9, 0.8]`
- `worldSpeed(mph) = 5 + mph * 0.16`

During the `'run'` phase in `updateCar(dt, ts)`:
- **Normal acceleration:**
  `acc = c.A0 * GEAR_K[c.gear] * (1 - Math.pow(c.mph / c.vmax, 2))` where `c.vmax = 112` and `c.A0 = PARAMS.powerBase + Math.min(18, G.catches * 0.85)`.
- **RPM & Shifting:**
  `c.rpm = 900 + c.mph * GEARS[c.gear]`. When `c.rpm > 6300` and `c.gear < 5` and `c.shift <= 0`, `c.gear` increments, `c.shift` is set to `0.2` s, and `AudioFX.shift(...)` fires. During a shift (`c.shift > 0`), engine load drops to `0.15` and speed decays slightly (`-2.5 * sdt`).

## 3. Speed-Aware Steering & `gameCam` Containment (`src/sim/interceptor.ts`)

To prevent high-speed lateral overshoots off-screen while keeping smooth banking arcs:

1. **Centralized Spawns & Waypoints:**
   - `newWaypoint(evade)` samples `pointFromNDC` within `nx ∈ [-0.55, 0.55]`, `ny ∈ [-0.3, 0.5]`, and depth `[20, 46]`. When `evade` is true, it picks among 7 candidates maximizing screen distance from `G.ret`.
   - `spawnCar()` spawns within `nx ∈ [-0.55, 0.55]` and initializes velocity biased along depth (`Math.cos(a) * 0.5, U.rand(-0.12, 0.12), Math.sin(a)`).
2. **Speed-Aware Max Steering:**
   - `const maxSteer = Math.max(9 * c.agility * PARAMS.agility, (spd * spd) / 14);`
   - This bounds the turning radius to at most ~14 world units regardless of speed, ensuring the vehicle can carve back inside the frustum before escaping the viewport.
3. **`gameCam` Projection Containment:**
   - Soft boundary check projects `c.pos` onto the fixed `gameCam` into scratch `_ndc`. If `|_ndc.x| > 0.6`, `_ndc.y > 0.65`, or `_ndc.y < -0.45` (with `c.boundT <= 0`), `c.boundT = 0.4` and a new central waypoint is selected.
   - Hard clamp after `c.pos.addScaledVector(c.vel, sdt)`: if `|_ndc.x| > 0.85`, `_ndc.y > 0.8`, or `_ndc.y < -0.6`, `_ndc` is clamped to `[-0.85, 0.85]` × `[-0.6, 0.8]` and unprojected back via `gameCam`, velocity is damped (`c.vel.multiplyScalar(0.85)`), and `newWaypoint(false)` redirects inward. Depth `z` is clamped to `[gameCam.position.z - 60, gameCam.position.z - 12]` and `y >= 2.4`.
4. **Bank & Quaternion Slerp:**
   - Yaw angular velocity (`car.yawRate`) drives roll banking (`car.bank` clamped to `[-0.7, 0.7]`), smoothed into `car.q` via exponential quaternion `slerp`.

## 4. Pre-Ignition Discharges & 88 MPH Escape

- From `74` to `88` MPH (`THRESHOLD`), `c.charge = U.clamp((c.mph - 74) / (88 - 74), 0, 1)` drives electrical arc bolts across the chassis, rear sparks, and audio crackles.
- Three sequential plasma discharges (`dischargeFx(0..2)`) fire at `84`, `86`, and `87.3` MPH.
- At `c.mph >= 88`, `escape()` transitions to `phase = 'escape'`:
  - Decrements `G.lives`, resets `G.combo = 1`, triggers `hitStop = 0.06`, trauma `0.75`, `fovKick = 9`, white-cyan flash, and anamorphic flare.
  - Over `0.3` s (`escT`), the vehicle rockets forward along its velocity vector while recording breadcrumbs in `c.hist`.
  - In `finishEscape()`, `buildSideTrail(trail, 1.0)` and `buildSideTrail(trail, -1.0)` generate **two parallel fire wakes** (`startWake(...)`) offset perpendicular to travel in `XZ` (`y - 0.35`), alongside a violet absorbable rift (`rifts.spawn(c.escOrigin)`).

## 5. Lock-On, Items, Drones & Locomotive Event

- **Dwell Lock-On (`src/sim/lock.ts`):**
  - Priority check order: Sentinel Drones (instant collision hazard -> `G.interference = 2.6`, resets lock) > Interceptor (`PARAMS.lockTime`, default `0.4s`) > Chronal Locomotive (`0.8s`) > Power-ups (`0.2s`).
  - During interference, lock-on fill rate is `0.45x` and the reticle jitters. When untargeted, lock progress decays at `2.4 * dt`.
  - **Rift Absorption:** Hovering over an active rift charges `G.riftCharge` at `0.5 * PARAMS.riftRate` per second. At `1.0`, it restores `+1` isotopic cell (or awards `350 * G.combo` bonus points if full).
- **Capture & Progression:**
  - Capturing the interceptor awards `Math.round((150 + Math.floor((88 - c.mph) * 12) + risk) * G.combo)` (`risk = 500` if `mph >= 75`), increments `G.combo` (up to `8`), and fills `G.stab`.
  - Every `3` captures (`G.stab >= 3`), `eraJump()` advances to the next era, unlocks it in `Store`, and triggers a `PMREM` environment transition.
  - Every `6` captures (`G.catches % 6 === 0`), `G.trainTimer` spawns the **Locomotora Cronal V-19** (`+1000` points and `+1` stability segment when captured).
  - Power-ups (`Celdas Isotópicas` and `Aero-Tabla Neón`) spawn starting at 2 captures (`G.catches % 3 === 2`), and Sentinel Drones (`max 2`) spawn starting at 4 captures.
