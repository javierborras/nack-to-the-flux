import * as THREE from 'three';
import {
  COSMIC_BASE_HIT_RADIUS,
  COSMIC_BOUNDS,
  type CosmicImpulseTier,
} from '../config/cosmicImpulse.config';
import { U, V3 } from '../core/math';
import { scene } from './renderer';

export type CosmicRingKind = 'log' | 'flux';

export interface CosmicNextRingMeta {
  scale: number;
  isFlux: boolean;
}

interface CosmicRingSlot {
  group: THREE.Group;
  outer: THREE.Mesh;
  inner: THREE.Mesh;
  logCore: THREE.Group;
  portal: THREE.Mesh;
  portalMat: THREE.MeshBasicMaterial;
  pos: THREE.Vector3;
  active: boolean;
  hit: boolean;
  popT: number;
  spin: number;
  kind: CosmicRingKind;
  baseScale: number;
  hitRadius: number;
  baseX: number;
  baseY: number;
  driftAmp: number;
  driftFreq: number;
  driftPhase: number;
}

const TIER_RING_COLORS = [
  new THREE.Color(0x5fd4ff).multiplyScalar(1.3),
  new THREE.Color(0xfde047).multiplyScalar(1.35),
  new THREE.Color(0xfb923c).multiplyScalar(1.4),
  new THREE.Color(0xff4560).multiplyScalar(1.45),
];

const PORTAL_LOG_COLOR = new THREE.Color(0x8b5cf6).multiplyScalar(0.72);
const PORTAL_FLUX_COLOR = new THREE.Color(0xfacc15).multiplyScalar(0.95);

const STAR_PALETTE: ReadonlyArray<[number, number, number]> = [
  [0.55, 0.88, 1.0],
  [0.78, 0.58, 1.0],
  [1.0, 0.85, 0.55],
  [0.92, 0.95, 1.0],
];

const STAR_COUNT = 650;
const RING_SLOTS = 8;
const WORMHOLE_COUNT = 10;

function createCosmicEnvironment() {
  const group = new THREE.Group();
  group.visible = false;
  scene.add(group);

  // 1. Warp Starstream (expanded center corridor r in [25, 94] so stars never obscure the train)
  const starPos = new Float32Array(STAR_COUNT * 6);
  const starCol = new Float32Array(STAR_COUNT * 6);
  const starData = new Float32Array(STAR_COUNT * 4); // x, y, z, speed
  for (let i = 0; i < STAR_COUNT; i++) {
    const a = Math.random() * Math.PI * 2;
    const r = U.rand(25, 94);
    const sx = Math.cos(a) * r;
    const sy = 11.5 + Math.sin(a) * r * 0.78;
    const sz = U.rand(-220, 30);
    const sp = U.rand(95, 145);
    starData[i * 4] = sx;
    starData[i * 4 + 1] = sy;
    starData[i * 4 + 2] = sz;
    starData[i * 4 + 3] = sp;
    const col = STAR_PALETTE[i % STAR_PALETTE.length];
    const radialFade = U.clamp((r - 25) / 16, 0.32, 1.0);
    const o = i * 6;
    starCol[o] = col[0] * 0.58 * radialFade;
    starCol[o + 1] = col[1] * 0.58 * radialFade;
    starCol[o + 2] = col[2] * 0.58 * radialFade;
    starCol[o + 3] = col[0] * 0.06 * radialFade;
    starCol[o + 4] = col[1] * 0.06 * radialFade;
    starCol[o + 5] = col[2] * 0.06 * radialFade;
  }
  const starGeo = new THREE.BufferGeometry();
  const starPA = new THREE.BufferAttribute(starPos, 3).setUsage(THREE.DynamicDrawUsage);
  starGeo.setAttribute('position', starPA);
  starGeo.setAttribute('color', new THREE.BufferAttribute(starCol, 3));
  const starMat = new THREE.LineBasicMaterial({
    vertexColors: true,
    transparent: true,
    opacity: 0.54,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
    fog: false,
    toneMapped: false,
  });
  const stars = new THREE.LineSegments(starGeo, starMat);
  stars.frustumCulled = false;
  group.add(stars);

  // 2. Distant Wormhole Corridor Rings
  const WORMHOLE_BASE_COLOR = new THREE.Color(0x5b3fd9).multiplyScalar(0.62);
  const WORMHOLE_OVERDRIVE_COLOR = new THREE.Color(0xe63956).multiplyScalar(0.8);
  const wormholeGeo = new THREE.TorusGeometry(29, 0.25, 8, 40);
  const wormholeMat = new THREE.MeshBasicMaterial({
    color: WORMHOLE_BASE_COLOR.clone(),
    transparent: true,
    opacity: 0.15,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
    fog: false,
    toneMapped: false,
  });
  const wormholes: THREE.Mesh[] = [];
  for (let i = 0; i < WORMHOLE_COUNT; i++) {
    const wm = new THREE.Mesh(wormholeGeo, wormholeMat);
    wm.position.set(0, 11.2, -220 + (i / WORMHOLE_COUNT) * 240);
    group.add(wm);
    wormholes.push(wm);
  }

  // 3. Collectible Cosmic Temporal Rings (8 pre-allocated slots, zero-GC)
  const outerGeo = new THREE.TorusGeometry(4.4, 0.18, 12, 44);
  const innerGeo = new THREE.TorusGeometry(3.75, 0.06, 8, 36);
  const portalGeo = new THREE.CircleGeometry(4.2, 28);
  const logBodyGeo = new THREE.CylinderGeometry(0.28, 0.28, 1.35, 10);
  const logBandGeo = new THREE.TorusGeometry(0.32, 0.045, 6, 16);

  const outerMat = new THREE.MeshBasicMaterial({
    color: TIER_RING_COLORS[1].clone(),
    toneMapped: false,
  });
  const innerMat = new THREE.MeshBasicMaterial({
    color: new THREE.Color(0x7fe0ff).multiplyScalar(1.15),
    toneMapped: false,
  });
  const fluxOuterMat = new THREE.MeshBasicMaterial({
    color: new THREE.Color(0xffe066).multiplyScalar(1.45),
    toneMapped: false,
  });
  const fluxInnerMat = new THREE.MeshBasicMaterial({
    color: new THREE.Color(0x5ef2ff).multiplyScalar(1.35),
    toneMapped: false,
  });
  const logWoodMat = new THREE.MeshStandardMaterial({
    color: 0xd97706,
    emissive: 0xb45309,
    emissiveIntensity: 0.75,
    roughness: 0.4,
    metalness: 0.25,
  });
  const logBandMat = new THREE.MeshBasicMaterial({
    color: new THREE.Color(0xfde047).multiplyScalar(1.3),
    toneMapped: false,
  });

  const rings: CosmicRingSlot[] = [];
  for (let i = 0; i < RING_SLOTS; i++) {
    const rg = new THREE.Group();
    rg.visible = false;

    const outer = new THREE.Mesh(outerGeo, outerMat);
    const inner = new THREE.Mesh(innerGeo, innerMat);
    const portalMat = new THREE.MeshBasicMaterial({
      color: PORTAL_LOG_COLOR.clone(),
      transparent: true,
      opacity: 0.1,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
      side: THREE.DoubleSide,
      toneMapped: false,
    });
    const portal = new THREE.Mesh(portalGeo, portalMat);

    const logCore = new THREE.Group();
    const logMesh = new THREE.Mesh(logBodyGeo, logWoodMat);
    const b1 = new THREE.Mesh(logBandGeo, logBandMat);
    b1.rotation.x = Math.PI / 2;
    b1.position.y = 0.35;
    const b2 = new THREE.Mesh(logBandGeo, logBandMat);
    b2.rotation.x = Math.PI / 2;
    b2.position.y = -0.35;
    logCore.add(logMesh, b1, b2);
    logCore.rotation.z = 0.48;

    rg.add(outer, inner, portal, logCore);
    group.add(rg);
    rings.push({
      group: rg,
      outer,
      inner,
      logCore,
      portal,
      portalMat,
      pos: V3(),
      active: false,
      hit: false,
      popT: 0,
      spin: i * 0.8,
      kind: 'log',
      baseScale: 1,
      hitRadius: COSMIC_BASE_HIT_RADIUS,
      baseX: 0,
      baseY: COSMIC_BOUNDS.centerY,
      driftAmp: 0,
      driftFreq: 2,
      driftPhase: 0,
    });
  }

  let spawnTimer = 0;
  let curvePhase = 0;
  let stepIdx = 0;
  let spawnCount = 0;
  let flankSign = 1;
  let quadrantIdx = 0;
  let orbitAngle = 0;
  let orbitDir = 1;
  let lastX = 0;
  let lastY: number = COSMIC_BOUNDS.centerY;
  let curRingSpeed = 60;

  function pickPatternPoint(
    pattern: CosmicImpulseTier['pattern'],
    isTouch: boolean
  ): [number, number] {
    let rx = 0;
    let ry: number = COSMIC_BOUNDS.centerY;

    let activePattern = pattern;
    if (pattern === 'apex_gauntlet') {
      const cycle = Math.floor(stepIdx / 3) % 3;
      activePattern = cycle === 0 ? 'perimeter_orbit' : cycle === 1 ? 'flank_alternate' : 'diagonal_cross';
    }

    if (activePattern === 'wave_weave') {
      curvePhase += 0.92;
      rx = Math.sin(curvePhase) * 8.6 + U.rand(-1.4, 1.4);
      ry = COSMIC_BOUNDS.centerY + Math.cos(curvePhase * 0.88) * 3.8 + U.rand(-0.9, 0.9);
    } else if (activePattern === 'flank_alternate') {
      flankSign = -flankSign;
      rx = flankSign * U.rand(5.4, 9.8);
      const ySign = stepIdx % 2 === 0 ? 1 : -1;
      ry = COSMIC_BOUNDS.centerY + ySign * U.rand(1.6, 4.1);
    } else if (activePattern === 'quadrant_hop') {
      quadrantIdx = (quadrantIdx + (stepIdx % 3 === 0 ? 2 : 1)) % 4;
      const sx = quadrantIdx === 0 || quadrantIdx === 3 ? 1 : -1;
      const sy = quadrantIdx < 2 ? 1 : -1;
      rx = sx * U.rand(5.2, 9.8);
      ry = COSMIC_BOUNDS.centerY + sy * U.rand(2.0, 4.3);
    } else if (activePattern === 'perimeter_orbit') {
      if (stepIdx > 0 && stepIdx % 5 === 0) orbitDir = -orbitDir;
      orbitAngle += orbitDir * 1.08;
      rx = Math.cos(orbitAngle) * 9.4 + U.rand(-0.6, 0.6);
      ry = COSMIC_BOUNDS.centerY + Math.sin(orbitAngle) * 4.2 + U.rand(-0.4, 0.4);
    } else {
      // diagonal_cross
      const sx = stepIdx % 2 === 0 ? 1 : -1;
      const sy = ((stepIdx >> 1) ^ (stepIdx & 1)) === 0 ? 1 : -1;
      rx = sx * U.rand(6.2, 10.0);
      ry = COSMIC_BOUNDS.centerY + sy * U.rand(2.4, 4.4);
    }

    if (isTouch) {
      rx *= 0.92;
      ry = COSMIC_BOUNDS.centerY + (ry - COSMIC_BOUNDS.centerY) * 0.92;
    }
    rx = U.clamp(rx, COSMIC_BOUNDS.minX, COSMIC_BOUNDS.maxX);
    ry = U.clamp(ry, COSMIC_BOUNDS.minY, COSMIC_BOUNDS.maxY);
    return [rx, ry];
  }

  function spawnRingAt(
    zPos: number,
    tier: CosmicImpulseTier,
    ringScale: number,
    trainPos: THREE.Vector3,
    idleTime: number,
    isTouch: boolean,
    isFlux: boolean
  ): boolean {
    let slot: CosmicRingSlot | null = null;
    for (let i = 0; i < RING_SLOTS; i++) {
      if (!rings[i].active) {
        slot = rings[i];
        break;
      }
    }
    if (!slot) return false;

    const effectiveScale = isFlux ? ringScale * 1.04 : ringScale;
    const hitRadius = COSMIC_BASE_HIT_RADIUS * effectiveScale * (isFlux ? 1.04 : 1.0);
    let rx = 0;
    let ry: number = COSMIC_BOUNDS.centerY;

    if (isFlux) {
      const awaySign = trainPos.x >= 0 ? -1 : 1;
      const trainImpactY = trainPos.y + 1.8;
      rx = awaySign * U.rand(6.6, 9.8);
      ry =
        trainImpactY >= COSMIC_BOUNDS.centerY
          ? U.rand(COSMIC_BOUNDS.minY + 0.3, COSMIC_BOUNDS.centerY - 2.0)
          : U.rand(COSMIC_BOUNDS.centerY + 2.0, COSMIC_BOUNDS.maxY - 0.3);
      if (isTouch) {
        rx *= 0.92;
        ry = COSMIC_BOUNDS.centerY + (ry - COSMIC_BOUNDS.centerY) * 0.92;
      }
    } else {
      const [px, py] = pickPatternPoint(tier.pattern, isTouch);
      rx = px;
      ry = py;

      if (tier.level >= 1 || spawnCount >= 2) {
        // Guard 1: Dead-center exclusion
        const dcx = rx - COSMIC_BOUNDS.centerX;
        const dcy = ry - COSMIC_BOUNDS.centerY;
        const dc = Math.hypot(dcx, dcy);
        if (dc < tier.minRadialFromCenter) {
          if (dc < 0.05) {
            flankSign = -flankSign;
            rx = flankSign * tier.minRadialFromCenter;
            ry = COSMIC_BOUNDS.centerY + (stepIdx % 2 === 0 ? 2.4 : -2.4);
          } else {
            const scaleOut = tier.minRadialFromCenter / dc;
            rx = COSMIC_BOUNDS.centerX + dcx * scaleOut;
            ry = COSMIC_BOUNDS.centerY + dcy * scaleOut;
          }
          rx = U.clamp(rx, COSMIC_BOUNDS.minX, COSMIC_BOUNDS.maxX);
          ry = U.clamp(ry, COSMIC_BOUNDS.minY, COSMIC_BOUNDS.maxY);
        }

        // Guard 2: Universal anti-camping (repels any stationary position >= 0.45s)
        if (idleTime >= 0.45) {
          const trainImpactY = trainPos.y + 1.8;
          if (Math.hypot(rx - trainPos.x, ry - trainImpactY) < hitRadius + 2.2) {
            const awaySign = trainPos.x >= 0 ? -1 : 1;
            rx = awaySign * U.rand(6.8, 10.0);
            ry =
              trainImpactY >= COSMIC_BOUNDS.centerY
                ? U.rand(COSMIC_BOUNDS.minY + 0.3, COSMIC_BOUNDS.centerY - 1.8)
                : U.rand(COSMIC_BOUNDS.centerY + 1.8, COSMIC_BOUNDS.maxY - 0.3);
          }
        }

        // Guard 3: Minimum consecutive delta from previous ring
        if (Math.hypot(rx - lastX, ry - lastY) < tier.minDeltaFromPrev) {
          rx = (lastX >= 0 ? -1 : 1) * U.rand(6.2, 9.8);
          ry =
            lastY >= COSMIC_BOUNDS.centerY
              ? U.rand(COSMIC_BOUNDS.minY + 0.4, COSMIC_BOUNDS.centerY - 1.4)
              : U.rand(COSMIC_BOUNDS.centerY + 1.4, COSMIC_BOUNDS.maxY - 0.4);
        }
      }
    }

    rx = U.clamp(rx, COSMIC_BOUNDS.minX, COSMIC_BOUNDS.maxX);
    ry = U.clamp(ry, COSMIC_BOUNDS.minY, COSMIC_BOUNDS.maxY);
    lastX = rx;
    lastY = ry;
    stepIdx++;
    spawnCount++;

    slot.kind = isFlux ? 'flux' : 'log';
    slot.baseScale = effectiveScale;
    slot.hitRadius = hitRadius;
    slot.baseX = rx;
    slot.baseY = ry;
    slot.driftAmp = isFlux ? 0 : tier.driftAmp;
    slot.driftFreq = 2.0 + (stepIdx % 3) * 0.42;
    slot.driftPhase = stepIdx * 1.3;

    slot.outer.material = isFlux ? fluxOuterMat : outerMat;
    slot.inner.material = isFlux ? fluxInnerMat : innerMat;
    slot.portalMat.color.copy(isFlux ? PORTAL_FLUX_COLOR : PORTAL_LOG_COLOR);
    slot.portalMat.opacity = isFlux ? 0.16 : 0.1;

    slot.pos.set(rx, ry, zPos);
    slot.active = true;
    slot.hit = false;
    slot.popT = 0;
    slot.group.position.copy(slot.pos);
    slot.group.scale.setScalar(effectiveScale);
    slot.logCore.visible = true;
    slot.group.visible = true;
    return true;
  }

  return {
    group,
    start(baseTier: CosmicImpulseTier): void {
      group.visible = true;
      outerMat.color.copy(TIER_RING_COLORS[1]);
      wormholeMat.color.copy(WORMHOLE_BASE_COLOR);
      wormholeMat.opacity = 0.15;
      starMat.opacity = 0.54;
      curvePhase = Math.random() * Math.PI * 2;
      stepIdx = 0;
      spawnCount = 0;
      flankSign = Math.random() < 0.5 ? 1 : -1;
      quadrantIdx = Math.floor(Math.random() * 4);
      orbitAngle = Math.random() * Math.PI * 2;
      orbitDir = 1;
      lastX = 0;
      lastY = COSMIC_BOUNDS.centerY;
      curRingSpeed = baseTier.ringSpeed;
      spawnTimer = 0.92;
      for (let i = 0; i < RING_SLOTS; i++) {
        rings[i].active = false;
        rings[i].group.visible = false;
      }
      const origin = V3(0, 11.2, 0);
      spawnRingAt(-60, baseTier, baseTier.ringScale, origin, 0, false, false);
      spawnRingAt(-112, baseTier, baseTier.ringScale, origin, 0, false, false);
      spawnRingAt(-164, baseTier, baseTier.ringScale, origin, 0, false, false);
    },
    stop(): void {
      group.visible = false;
      for (let i = 0; i < RING_SLOTS; i++) {
        rings[i].active = false;
        rings[i].group.visible = false;
      }
    },
    setPhase(phase: 1 | 2 | 3): void {
      outerMat.color.copy(TIER_RING_COLORS[phase]);
    },
    setTier(tier: 0 | 1 | 2 | 3): void {
      outerMat.color.copy(TIER_RING_COLORS[tier]);
    },
    getNextRing(out: THREE.Vector3, metaOut?: CosmicNextRingMeta): boolean {
      let bestZ = -Infinity;
      let best: CosmicRingSlot | null = null;
      for (let i = 0; i < RING_SLOTS; i++) {
        const r = rings[i];
        if (!r.active || r.hit || r.pos.z > 2) continue;
        if (r.pos.z > bestZ) {
          bestZ = r.pos.z;
          best = r;
        }
      }
      if (!best) return false;
      out.copy(best.pos);
      if (metaOut) {
        metaOut.scale = best.baseScale;
        metaOut.isFlux = best.kind === 'flux';
      }
      return true;
    },
    update(
      dt: number,
      t: number,
      trainPos: THREE.Vector3,
      tier: CosmicImpulseTier,
      speedMult: number,
      targetRingSpeed: number,
      spawnInterval: number,
      ringScale: number,
      idleTime: number,
      isTouch: boolean,
      wantFlux: boolean,
      onFluxSpawned: () => void,
      onHit: (pos: THREE.Vector3, kind: CosmicRingKind) => void,
      onMiss: (pos: THREE.Vector3, kind: CosmicRingKind) => void
    ): void {
      const boostFactor = Math.max(0, speedMult - 1);
      // Hard-capped star trail length so high overdrive never converges into a white wall
      const trailMult = 0.045 + Math.min(0.11, boostFactor * 0.032);
      starMat.opacity = U.lerp(0.54, 0.38, U.clamp(boostFactor / 2.5, 0, 1));

      for (let i = 0; i < STAR_COUNT; i++) {
        const d = i * 4;
        const sp = starData[d + 3] * speedMult;
        let z = starData[d + 2] + sp * dt;
        if (z > 30) z -= 250;
        starData[d + 2] = z;
        const x = starData[d];
        const y = starData[d + 1];
        const trailLen = Math.min(26, sp * trailMult);
        const o = i * 6;
        starPos[o] = x;
        starPos[o + 1] = y;
        starPos[o + 2] = z;
        starPos[o + 3] = x;
        starPos[o + 4] = y;
        starPos[o + 5] = Math.max(-230, z - trailLen);
      }
      starPA.needsUpdate = true;

      // Advance wormhole tunnel rings
      wormholeMat.color
        .copy(WORMHOLE_BASE_COLOR)
        .lerp(WORMHOLE_OVERDRIVE_COLOR, U.clamp(boostFactor / 1.2, 0, 1));
      wormholeMat.opacity = 0.15 + U.clamp(boostFactor / 1.2, 0, 1) * 0.09;
      for (let i = 0; i < WORMHOLE_COUNT; i++) {
        const wm = wormholes[i];
        wm.position.z += 72 * speedMult * dt;
        if (wm.position.z > 24) wm.position.z -= 240;
        wm.rotation.z = t * (0.25 + boostFactor * 0.65) + i * 0.4;
      }

      // Spawn new collectible temporal rings
      curRingSpeed = U.damp(curRingSpeed, targetRingSpeed, 4.0, dt);
      spawnTimer -= dt;
      if (spawnTimer <= 0) {
        spawnTimer = spawnInterval;
        const spawned = spawnRingAt(-190, tier, ringScale, trainPos, idleTime, isTouch, wantFlux);
        if (spawned && wantFlux) onFluxSpawned();
      }

      // Advance collectible rings & check locomotive pass-through
      for (let i = 0; i < RING_SLOTS; i++) {
        const r = rings[i];
        if (!r.active) continue;
        const prevZ = r.pos.z;
        r.pos.z += curRingSpeed * dt;

        if (!r.hit && r.driftAmp > 0) {
          r.pos.x = U.clamp(
            r.baseX + Math.sin(t * r.driftFreq + r.driftPhase) * r.driftAmp,
            COSMIC_BOUNDS.minX,
            COSMIC_BOUNDS.maxX
          );
        }
        r.group.position.copy(r.pos);

        if (r.hit) {
          r.popT -= dt;
          const p = U.clamp(r.popT / 0.4, 0, 1);
          r.group.scale.setScalar(r.baseScale * (1 + (1 - p) * 0.7));
          r.portalMat.opacity = 0.24 * p;
          if (r.popT <= 0) {
            r.active = false;
            r.group.visible = false;
          }
          continue;
        }

        const spinMult = r.kind === 'flux' ? 1.7 : 1.0;
        r.outer.rotation.z += dt * 1.4 * spinMult;
        r.inner.rotation.z -= dt * 2.3 * spinMult;
        r.logCore.rotation.y += dt * 3.4 * spinMult;

        if (r.pos.z >= trainPos.z - 2.5 && prevZ <= trainPos.z + 4.5) {
          const dist = Math.hypot(r.pos.x - trainPos.x, r.pos.y - (trainPos.y + 1.8));
          if (dist < r.hitRadius) {
            r.hit = true;
            r.popT = 0.4;
            r.logCore.visible = false;
            onHit(r.pos, r.kind);
            continue;
          }
        }

        if (r.pos.z > 16) {
          r.active = false;
          r.group.visible = false;
          onMiss(r.pos, r.kind);
        }
      }
    },
  };
}

export const cosmos = createCosmicEnvironment();
