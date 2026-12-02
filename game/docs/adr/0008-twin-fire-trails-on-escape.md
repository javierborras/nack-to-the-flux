# ADR-0008: Twin Fire Trails on 88 MPH Escape

- **Status:** Accepted
- **Date:** 2026-12-01

## Context

On an 88 MPH escape (`finishEscape()` in `src/sim/interceptor.ts`), the vehicle originally emitted a single centered fire wake (`startWake(c.hist.slice())`). Visually, a four-wheel hover-coupe breaking the temporal barrier reads much more clearly when leaving two parallel wheel-track fire trails alongside the burst glow and space-time rift.

## Decision

Add `buildSideTrail(nodes, side)` in `src/sim/interceptor.ts` to compute perpendicular XZ offsets (`±1.0` units, `y - 0.35`) along the recorded flight breadcrumb path `c.hist`, and invoke `startWake(...)` for both `+1.0` and `-1.0` sides when `finishEscape()` runs.

## Consequences

- Twin parallel fire trails ignite and progressively burn out from origin to tail over `4.4 s` using the existing `glow` (`2600`) and `smoke` (`420`) particle pools without changing drivetrain or rift mechanics.
- `buildSideTrail` runs once per escape event (not inside the per-frame loop); its `new THREE.Vector3` allocations occur strictly on escape completion.
