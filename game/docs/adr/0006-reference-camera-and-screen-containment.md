# ADR-0006: Reference Camera and Screen Containment

- **Status:** Accepted
- **Date:** 2026-12-01

## Context

Unprojecting spawns or testing screen bounds against the render `camera` causes targets to drift off-screen when pointer parallax, trauma shake, or dynamic FOV kicks are active. Furthermore, a constant low steering force (`maxSteer = 9 * agility`) gives the interceptor a ~60-unit turn radius at peak speed (~23 u/s), causing it to overshoot the sides of the ~25–30-unit wide playfield.

## Decision

1. Maintain an unshaken, neutral `gameCam` synchronized on init and `resize()` (`gameCam.updateMatrixWorld(true)`), and perform all spawn unprojections (`pointFromNDC`) and containment projections against `gameCam`.
2. Scale steering force with speed (`maxSteer = Math.max(9 * c.agility * PARAMS.agility, (spd * spd) / 14)`), narrow waypoint/spawn NDC X to `[-0.55, 0.55]`, bias initial spawn velocity along depth, and enforce soft (`|x| > 0.6`) plus hard (`|x| > 0.85`, `y ∈ [-0.6, 0.8]`, `z ∈ [gameCam.z - 60, gameCam.z - 12]`) containment during the `'run'` phase.

## Consequences

- The interceptor remains reliably inside the visible frustum at all speeds up to 88 MPH while preserving smooth banking arcs and the unrestricted `'escape'` fly-away behavior.
- Camera shake, parallax, and FOV kicks never corrupt gameplay hitboxes or waypoint placement.
