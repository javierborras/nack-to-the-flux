import * as THREE from 'three';
import { AudioFX } from '../audio/engine';
import { U, V3 } from '../core/math';
import { pulseLight } from './lights';
import { camera, scene } from './renderer';
import { TEX } from './textures';

const PART_VS = /* glsl */ `
  attribute float aAlpha; attribute float aSize; attribute vec3 aColor;
  varying vec3 vC; varying float vA;
  uniform float uScale;
  void main() {
    vC = aColor; vA = aAlpha;
    vec4 mv = modelViewMatrix * vec4(position, 1.0);
    gl_PointSize = aSize * uScale / max(0.1, -mv.z);
    gl_Position = projectionMatrix * mv;
  }`;

const PART_FS = /* glsl */ `
  uniform sampler2D uTex;
  varying vec3 vC; varying float vA;
  void main() {
    vec4 t = texture2D(uTex, gl_PointCoord);
    gl_FragColor = vec4(vC * t.rgb, t.a * vA);
    #include <tonemapping_fragment>
    #include <colorspace_fragment>
  }`;

export class Particles {
  readonly max: number;
  n = 0;
  private prevN = 0;
  readonly p: Float32Array;
  readonly v: Float32Array;
  readonly c: Float32Array;
  readonly a: Float32Array;
  readonly s: Float32Array;
  readonly life: Float32Array;
  readonly maxLife: Float32Array;
  readonly size: Float32Array;
  readonly grav: Float32Array;
  readonly drag: Float32Array;
  readonly grow: Float32Array;
  readonly aP: THREE.BufferAttribute;
  readonly aC: THREE.BufferAttribute;
  readonly aA: THREE.BufferAttribute;
  readonly aS: THREE.BufferAttribute;
  readonly mat: THREE.ShaderMaterial;
  readonly points: THREE.Points;
  readonly geo: THREE.BufferGeometry;

  constructor(max: number, tex: THREE.Texture, blending: THREE.Blending) {
    this.max = max;
    this.p = new Float32Array(max * 3);
    this.v = new Float32Array(max * 3);
    this.c = new Float32Array(max * 3);
    this.a = new Float32Array(max);
    this.s = new Float32Array(max);
    this.life = new Float32Array(max);
    this.maxLife = new Float32Array(max);
    this.size = new Float32Array(max);
    this.grav = new Float32Array(max);
    this.drag = new Float32Array(max);
    this.grow = new Float32Array(max);
    const g = new THREE.BufferGeometry();
    this.aP = new THREE.BufferAttribute(this.p, 3).setUsage(THREE.DynamicDrawUsage);
    this.aC = new THREE.BufferAttribute(this.c, 3).setUsage(THREE.DynamicDrawUsage);
    this.aA = new THREE.BufferAttribute(this.a, 1).setUsage(THREE.DynamicDrawUsage);
    this.aS = new THREE.BufferAttribute(this.s, 1).setUsage(THREE.DynamicDrawUsage);
    g.setAttribute('position', this.aP);
    g.setAttribute('aColor', this.aC);
    g.setAttribute('aAlpha', this.aA);
    g.setAttribute('aSize', this.aS);
    g.setDrawRange(0, 0);
    this.mat = new THREE.ShaderMaterial({
      uniforms: { uTex: { value: tex }, uScale: { value: 500 } },
      vertexShader: PART_VS,
      fragmentShader: PART_FS,
      transparent: true,
      depthWrite: false,
      blending,
      fog: false,
    });
    this.points = new THREE.Points(g, this.mat);
    this.points.frustumCulled = false;
    this.points.renderOrder = 5;
    this.geo = g;
    scene.add(this.points);
  }

  spawn(
    x: number,
    y: number,
    z: number,
    vx: number,
    vy: number,
    vz: number,
    life: number,
    size: number,
    r: number,
    g: number,
    b: number,
    grav = 0,
    drag = 0,
    grow = 0
  ): void {
    if (this.n >= this.max) return;
    const i = this.n++;
    const i3 = i * 3;
    this.p[i3] = x;
    this.p[i3 + 1] = y;
    this.p[i3 + 2] = z;
    this.v[i3] = vx;
    this.v[i3 + 1] = vy;
    this.v[i3 + 2] = vz;
    this.c[i3] = r;
    this.c[i3 + 1] = g;
    this.c[i3 + 2] = b;
    this.life[i] = life;
    this.maxLife[i] = life;
    this.size[i] = size;
    this.grav[i] = grav;
    this.drag[i] = drag;
    this.grow[i] = grow;
  }

  private copySlot(i: number, j: number): void {
    const i3 = i * 3;
    const j3 = j * 3;
    for (let k = 0; k < 3; k++) {
      this.p[i3 + k] = this.p[j3 + k];
      this.v[i3 + k] = this.v[j3 + k];
      this.c[i3 + k] = this.c[j3 + k];
    }
    this.life[i] = this.life[j];
    this.maxLife[i] = this.maxLife[j];
    this.size[i] = this.size[j];
    this.grav[i] = this.grav[j];
    this.drag[i] = this.drag[j];
    this.grow[i] = this.grow[j];
  }

  update(dt: number): void {
    if (this.n === 0 && this.prevN === 0) return;
    for (let i = this.n - 1; i >= 0; i--) {
      this.life[i] -= dt;
      if (this.life[i] <= 0) {
        this.n--;
        if (i !== this.n) this.copySlot(i, this.n);
        continue;
      }
      const i3 = i * 3;
      const dr = this.drag[i];
      const dmp = dr !== 0 ? Math.exp(-dr * dt) : 1;
      this.v[i3] *= dmp;
      this.v[i3 + 1] = this.v[i3 + 1] * dmp + this.grav[i] * dt;
      this.v[i3 + 2] *= dmp;
      this.p[i3] += this.v[i3] * dt;
      this.p[i3 + 1] += this.v[i3 + 1] * dt;
      this.p[i3 + 2] += this.v[i3 + 2] * dt;
    }
    for (let i = 0; i < this.n; i++) {
      const f = this.life[i] / this.maxLife[i];
      const age = this.maxLife[i] - this.life[i];
      this.a[i] = Math.min(1, age / 0.04) * f;
      this.s[i] = this.size[i] * (1 + this.grow[i] * (1 - f));
    }
    this.geo.setDrawRange(0, this.n);
    if (this.n > 0) {
      this.aP.clearUpdateRanges();
      this.aP.addUpdateRange(0, this.n * 3);
      this.aC.clearUpdateRanges();
      this.aC.addUpdateRange(0, this.n * 3);
      this.aA.clearUpdateRanges();
      this.aA.addUpdateRange(0, this.n);
      this.aS.clearUpdateRanges();
      this.aS.addUpdateRange(0, this.n);
      this.aP.needsUpdate = this.aC.needsUpdate = this.aA.needsUpdate = this.aS.needsUpdate = true;
    }
    this.prevN = this.n;
  }

  clear(): void {
    this.n = 0;
    this.prevN = 0;
    this.geo.setDrawRange(0, 0);
  }
}

export const glow = new Particles(2600, TEX.soft, THREE.AdditiveBlending);
export const smoke = new Particles(420, TEX.smoke, THREE.NormalBlending);
smoke.points.renderOrder = 4;
export const flames = new Particles(1200, TEX.soft, THREE.NormalBlending);
flames.points.renderOrder = 5;

const _rv = V3();
export function randDir(out: THREE.Vector3): THREE.Vector3 {
  const u = Math.random() * 2 - 1;
  const th = Math.random() * Math.PI * 2;
  const s = Math.sqrt(1 - u * u);
  return out.set(s * Math.cos(th), u, s * Math.sin(th));
}

export interface BurstOptions {
  speed?: [number, number];
  life?: [number, number];
  size?: [number, number];
  colors?: Array<[number, number, number]>;
  up?: number;
  grav?: number;
  drag?: number;
  grow?: number;
}

export function burstAt(pos: THREE.Vector3, n: number, o: BurstOptions = {}): void {
  const sp = o.speed || [2, 8];
  const lf = o.life || [0.3, 0.7];
  const sz = o.size || [0.3, 0.8];
  const cols = o.colors || [[3, 3, 3]];
  for (let i = 0; i < n; i++) {
    randDir(_rv);
    const s = U.rand(sp[0], sp[1]);
    const c = cols[i % cols.length];
    glow.spawn(
      pos.x,
      pos.y,
      pos.z,
      _rv.x * s,
      _rv.y * s + (o.up || 0),
      _rv.z * s,
      U.rand(lf[0], lf[1]),
      U.rand(sz[0], sz[1]),
      c[0],
      c[1],
      c[2],
      o.grav || 0,
      o.drag ?? 1.5,
      o.grow || 0
    );
  }
}

interface FlareSlot {
  streak: THREE.Sprite;
  core: THREE.Sprite;
  life: number;
  max: number;
  w: number;
  k: number;
  col: THREE.Color;
  pos: THREE.Vector3;
}

// Anamorphic horizontal lens flares
export const flares = (() => {
  const pool: FlareSlot[] = [];
  for (let i = 0; i < 8; i++) {
    const streak = new THREE.Sprite(
      new THREE.SpriteMaterial({
        map: TEX.streak,
        transparent: true,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
        depthTest: false,
        fog: false,
        toneMapped: false,
      })
    );
    const core = new THREE.Sprite(
      new THREE.SpriteMaterial({
        map: TEX.soft,
        transparent: true,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
        depthTest: false,
        fog: false,
        toneMapped: false,
      })
    );
    streak.visible = core.visible = false;
    streak.renderOrder = core.renderOrder = 30;
    scene.add(streak, core);
    pool.push({ streak, core, life: 0, max: 1, w: 20, k: 1, col: new THREE.Color(), pos: V3() });
  }
  return {
    fire(
      pos: THREE.Vector3,
      { width = 26, life = 0.6, intensity = 3, color = 0x9fd8ff } = {}
    ): void {
      const f = pool.find((p) => p.life <= 0) || pool.reduce((a, b) => (a.life < b.life ? a : b));
      f.life = f.max = life;
      f.w = width;
      f.k = intensity;
      f.col.set(color);
      f.pos.copy(pos);
      f.streak.visible = f.core.visible = true;
    },
    update(dt: number): void {
      for (const f of pool) {
        if (f.life <= 0) continue;
        f.life -= dt;
        if (f.life <= 0) {
          f.streak.visible = f.core.visible = false;
          continue;
        }
        const t = f.life / f.max;
        const e = t * t;
        f.streak.position.copy(f.pos);
        f.core.position.copy(f.pos);
        f.streak.material.color.copy(f.col).multiplyScalar(f.k);
        f.streak.material.opacity = e;
        f.streak.scale.set(f.w * (0.65 + 0.35 * (1 - t)), f.w * 0.05, 1);
        f.core.material.color.setRGB(f.k, f.k, f.k);
        f.core.material.opacity = e;
        const cs = f.w * 0.16 * (0.6 + e * 0.8);
        f.core.scale.set(cs, cs, 1);
      }
    },
    clear(): void {
      pool.forEach((f) => {
        f.life = 0;
        f.streak.visible = f.core.visible = false;
      });
    },
  };
})();

export function writeBolt(
  arr: Float32Array,
  offset: number,
  from: THREE.Vector3,
  to: THREE.Vector3,
  segs: number,
  jitter: number
): number {
  let k = offset;
  let px = from.x;
  let py = from.y;
  let pz = from.z;
  for (let s = 1; s <= segs; s++) {
    const t = s / segs;
    const j = s === segs ? 0 : jitter * Math.sin(t * Math.PI);
    const nx = U.lerp(from.x, to.x, t) + U.rand(-j, j);
    const ny = U.lerp(from.y, to.y, t) + U.rand(-j, j);
    const nz = U.lerp(from.z, to.z, t) + U.rand(-j, j) * 0.6;
    arr[k++] = px;
    arr[k++] = py;
    arr[k++] = pz;
    arr[k++] = nx;
    arr[k++] = ny;
    arr[k++] = nz;
    px = nx;
    py = ny;
    pz = nz;
  }
  return k;
}
export const lightning = (() => {
  const SEG = 120;
  const pos = new Float32Array(SEG * 6);
  const geo = new THREE.BufferGeometry();
  const attr = new THREE.BufferAttribute(pos, 3).setUsage(THREE.DynamicDrawUsage);
  geo.setAttribute('position', attr);
  geo.setDrawRange(0, 0);
  const mat = new THREE.LineBasicMaterial({
    color: new THREE.Color(0.85, 0.9, 1).multiplyScalar(7),
    transparent: true,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
    fog: false,
    toneMapped: false,
  });
  const line = new THREE.LineSegments(geo, mat);
  line.frustumCulled = false;
  line.renderOrder = 6;
  scene.add(line);
  let life = 0;
  let skyFlash = 0;
  const _m = V3();
  const _e = V3();
  const _off = V3();
  return {
    strike(from: THREE.Vector3, to: THREE.Vector3, { thunder = true, dist = 0.5 } = {}): void {
      const span = from.distanceTo(to);
      let k = writeBolt(pos, 0, from, to, 40, span * 0.05);
      for (let b = 0; b < 4; b++) {
        const t = U.rand(0.25, 0.7);
        _m.lerpVectors(from, to, t);
        _off.set(U.rand(-1, 1) * span * 0.18, -span * U.rand(0.08, 0.2), U.rand(-4, 4));
        _e.copy(_m).add(_off);
        k = writeBolt(pos, k, _m, _e, 18, _m.distanceTo(_e) * 0.08);
      }
      geo.setDrawRange(0, k / 3);
      attr.needsUpdate = true;
      life = 0.34;
      skyFlash = 1;
      pulseLight(to, 0xcfe0ff, 3500);
      if (thunder) AudioFX.thunder(dist);
    },
    update(dt: number): number {
      if (life > 0) {
        life -= dt;
        mat.opacity = life > 0 ? (Math.random() < 0.7 ? 1 : 0.15) * Math.min(1, life / 0.2) : 0;
        if (life <= 0) geo.setDrawRange(0, 0);
      }
      skyFlash = Math.max(0, skyFlash - dt * 3.2);
      return skyFlash * (Math.random() < 0.8 ? 1 : 0.4);
    },
    clear(): void {
      life = 0;
      skyFlash = 0;
      geo.setDrawRange(0, 0);
    },
  };
})();

export interface RiftSlot {
  group: THREE.Group;
  glowS: THREE.Sprite;
  coreS: THREE.Sprite;
  geo: THREE.BufferGeometry;
  attr: THREE.BufferAttribute;
  pos: Float32Array;
  lmat: THREE.LineBasicMaterial;
  life: number;
  max: number;
  regen: number;
  p: THREE.Vector3;
  alive: boolean;
}

export const rifts = (() => {
  const pool: RiftSlot[] = [];
  const BOLTS = 9;
  const SEGS = 6;
  for (let i = 0; i < 3; i++) {
    const group = new THREE.Group();
    group.visible = false;
    const glowS = new THREE.Sprite(
      new THREE.SpriteMaterial({
        map: TEX.soft,
        color: new THREE.Color(0xa45bff).multiplyScalar(2.6),
        transparent: true,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
        fog: false,
        toneMapped: false,
      })
    );
    const coreS = new THREE.Sprite(
      new THREE.SpriteMaterial({
        map: TEX.soft,
        color: new THREE.Color(1, 0.92, 1).multiplyScalar(5),
        transparent: true,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
        fog: false,
        toneMapped: false,
      })
    );
    const pos = new Float32Array(BOLTS * SEGS * 6);
    const geo = new THREE.BufferGeometry();
    const attr = new THREE.BufferAttribute(pos, 3).setUsage(THREE.DynamicDrawUsage);
    geo.setAttribute('position', attr);
    const lmat = new THREE.LineBasicMaterial({
      color: new THREE.Color(0.85, 0.7, 1).multiplyScalar(4),
      transparent: true,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
      fog: false,
      toneMapped: false,
    });
    const lines = new THREE.LineSegments(geo, lmat);
    lines.frustumCulled = false;
    group.add(glowS, coreS, lines);
    scene.add(group);
    pool.push({ group, glowS, coreS, geo, attr, pos, lmat, life: 0, max: 1, regen: 0, p: V3(), alive: false });
  }
  const _o2 = V3();
  const _t2 = V3();
  function regen(r: RiftSlot): void {
    let k = 0;
    for (let b = 0; b < BOLTS; b++) {
      randDir(_t2);
      _t2.z *= 0.35;
      _t2.normalize().multiplyScalar(U.rand(2.2, 6));
      k = writeBolt(r.pos, k, _o2.set(0, 0, 0), _t2, SEGS, 0.7);
    }
    r.attr.needsUpdate = true;
  }
  return {
    list: pool,
    spawn(p: THREE.Vector3): void {
      const r = pool.find((x) => !x.alive) || pool[0];
      r.alive = true;
      r.life = r.max = 3.6;
      r.p.copy(p);
      r.group.position.copy(p);
      r.group.visible = true;
      regen(r);
    },
    kill(r: RiftSlot): void {
      r.alive = false;
      r.group.visible = false;
    },
    update(dt: number, t: number): void {
      for (const r of pool) {
        if (!r.alive) continue;
        r.life -= dt;
        if (r.life <= 0) {
          this.kill(r);
          continue;
        }
        r.regen -= dt;
        if (r.regen <= 0) {
          r.regen = 0.05;
          regen(r);
        }
        const f = U.clamp(r.life / r.max, 0, 1);
        const fi = Math.min(1, (r.max - r.life) / 0.2);
        const pulse = 1 + Math.sin(t * 9) * 0.08;
        r.glowS.scale.setScalar(9 * pulse * (0.6 + 0.4 * fi));
        r.glowS.material.opacity = f * fi;
        r.coreS.scale.setScalar(2.2 * pulse);
        r.coreS.material.opacity = f * fi;
        r.lmat.opacity = f * fi * (Math.random() < 0.85 ? 1 : 0.3);
        r.group.rotation.z += dt * 0.6;
        if (Math.random() < 0.4) {
          glow.spawn(
            r.p.x + U.rand(-1, 1),
            r.p.y + U.rand(-1, 1),
            r.p.z + U.rand(-1, 1),
            U.rand(-1, 1),
            U.rand(-1, 1),
            U.rand(-0.5, 0.5),
            0.45,
            U.rand(0.25, 0.5),
            2.2,
            1.3,
            3.2,
            0,
            1
          );
        }
      }
    },
    clear(): void {
      pool.forEach((r) => this.kill(r));
    },
  };
})();

interface JumpBurstSlot {
  group: THREE.Group;
  burstA: THREE.Sprite;
  burstB: THREE.Sprite;
  core: THREE.Sprite;
  bolts: THREE.LineSegments;
  boltPos: Float32Array;
  boltAttr: THREE.BufferAttribute;
  boltMat: THREE.LineBasicMaterial;
  ring: THREE.Mesh;
  ringMat: THREE.MeshBasicMaterial;
  life: number;
  max: number;
  size: number;
  regen: number;
  pos: THREE.Vector3;
}

const _jbLook = V3();
const _jbOrigin = V3();
const _jbEnd = V3();
const _jbDir = V3();

export const jumpBursts = (() => {
  const pool: JumpBurstSlot[] = [];
  const BOLTS = 14;
  const SEGS = 5;
  const ringGeo = new THREE.RingGeometry(0.76, 1.0, 32);

  for (let i = 0; i < 2; i++) {
    const group = new THREE.Group();
    group.visible = false;

    const burstA = new THREE.Sprite(
      new THREE.SpriteMaterial({
        map: TEX.starburst,
        color: new THREE.Color(1.45, 1.8, 2.35),
        transparent: true,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
        fog: false,
        toneMapped: false,
      })
    );
    burstA.renderOrder = 22;

    const burstB = new THREE.Sprite(
      new THREE.SpriteMaterial({
        map: TEX.starburst,
        color: new THREE.Color(0.75, 1.25, 2.2),
        transparent: true,
        blending: THREE.NormalBlending,
        depthWrite: false,
        fog: false,
        toneMapped: false,
      })
    );
    burstB.material.rotation = 0.85;
    burstB.renderOrder = 21;

    const core = new THREE.Sprite(
      new THREE.SpriteMaterial({
        map: TEX.soft,
        color: new THREE.Color(3.8, 4.1, 4.6),
        transparent: true,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
        fog: false,
        toneMapped: false,
      })
    );
    core.renderOrder = 23;

    const boltPos = new Float32Array(BOLTS * SEGS * 6);
    const boltGeo = new THREE.BufferGeometry();
    const boltAttr = new THREE.BufferAttribute(boltPos, 3).setUsage(THREE.DynamicDrawUsage);
    boltGeo.setAttribute('position', boltAttr);
    const boltMat = new THREE.LineBasicMaterial({
      color: new THREE.Color(0.85, 0.94, 1.0).multiplyScalar(6.5),
      transparent: true,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
      fog: false,
      toneMapped: false,
    });
    const bolts = new THREE.LineSegments(boltGeo, boltMat);
    bolts.frustumCulled = false;
    bolts.renderOrder = 24;

    const ringMat = new THREE.MeshBasicMaterial({
      color: new THREE.Color(1.6, 2.2, 3.2),
      transparent: true,
      side: THREE.DoubleSide,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
      fog: false,
      toneMapped: false,
    });
    const ring = new THREE.Mesh(ringGeo, ringMat);
    ring.renderOrder = 20;

    group.add(burstB, burstA, core, bolts, ring);
    scene.add(group);
    pool.push({
      group,
      burstA,
      burstB,
      core,
      bolts,
      boltPos,
      boltAttr,
      boltMat,
      ring,
      ringMat,
      life: 0,
      max: 0.52,
      size: 16,
      regen: 0,
      pos: V3(),
    });
  }

  function regenBolts(s: JumpBurstSlot): void {
    let k = 0;
    const maxR = s.size * 0.44;
    for (let b = 0; b < BOLTS; b++) {
      randDir(_jbDir);
      _jbDir.x *= 1.25;
      _jbDir.y *= 0.85;
      _jbDir.normalize().multiplyScalar(U.rand(maxR * 0.45, maxR));
      _jbEnd.copy(_jbDir);
      k = writeBolt(s.boltPos, k, _jbOrigin.set(0, 0, 0), _jbEnd, SEGS, s.size * 0.045);
    }
    s.boltAttr.needsUpdate = true;
  }

  return {
    fire(
      pos: THREE.Vector3,
      dir: THREE.Vector3,
      { size = 16, life = 0.52 }: { size?: number; life?: number } = {}
    ): void {
      const s = pool.find((x) => x.life <= 0) || pool.reduce((a, b) => (a.life < b.life ? a : b));
      s.life = s.max = life;
      s.size = size;
      s.regen = 0.04;
      s.pos.copy(pos);
      s.group.position.copy(pos);
      s.group.visible = true;
      s.group.updateMatrixWorld(true);
      if (dir.lengthSq() > 1e-6) {
        _jbLook.copy(pos).add(dir);
        s.ring.lookAt(_jbLook);
      }
      s.burstA.material.rotation = U.rand(-0.2, 0.2);
      s.burstB.material.rotation = s.burstA.material.rotation + 0.85;
      regenBolts(s);
    },
    update(dt: number): void {
      for (const s of pool) {
        if (s.life <= 0) continue;
        s.life -= dt;
        if (s.life <= 0) {
          s.group.visible = false;
          continue;
        }
        const prog = 1 - s.life / s.max;
        const popRaw = Math.min(1, prog / 0.18);
        const pop = 1 - Math.pow(1 - popRaw, 3);
        const fade = Math.pow(Math.max(0, 1 - prog), 1.25);

        const w = s.size * (0.28 + 0.92 * pop) * (1 + prog * 0.18);
        const h = w * 0.76;
        s.burstA.scale.set(w, h, 1);
        s.burstA.material.opacity = fade;
        s.burstB.scale.set(w * 1.12, h * 1.06, 1);
        s.burstB.material.opacity = fade * 0.85;
        s.burstA.material.rotation += dt * 0.7;
        s.burstB.material.rotation -= dt * 0.9;

        const coreS = s.size * 0.3 * (0.35 + 0.75 * pop);
        s.core.scale.set(coreS, coreS * 0.85, 1);
        s.core.material.opacity = fade * fade;

        const ringS = U.lerp(1.2, s.size * 0.65, pop * (0.55 + 0.45 * prog));
        s.ring.scale.setScalar(ringS);
        s.ringMat.opacity = Math.pow(Math.max(0, 1 - prog), 1.9) * 0.75;

        s.regen -= dt;
        if (s.regen <= 0) {
          s.regen = 0.04;
          regenBolts(s);
        }
        s.boltMat.opacity = fade * (Math.random() < 0.8 ? 1 : 0.3);
      }
    },
    clear(): void {
      for (const s of pool) {
        s.life = 0;
        s.group.visible = false;
      }
    },
  };
})();

export const fluxOrb = (() => {
  const BOLTS = 6;
  const SEGS = 6;

  const orbSprite = new THREE.Sprite(
    new THREE.SpriteMaterial({
      map: TEX.starburst,
      color: new THREE.Color(2.0, 2.4, 3.2),
      transparent: true,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
      fog: false,
      toneMapped: false,
    })
  );
  orbSprite.renderOrder = 22;
  orbSprite.visible = false;

  const orbCore = new THREE.Sprite(
    new THREE.SpriteMaterial({
      map: TEX.soft,
      color: new THREE.Color(3.6, 4.0, 4.6),
      transparent: true,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
      fog: false,
      toneMapped: false,
    })
  );
  orbCore.renderOrder = 23;
  orbCore.visible = false;

  const arcPos = new Float32Array(BOLTS * SEGS * 6);
  const arcGeo = new THREE.BufferGeometry();
  const arcAttr = new THREE.BufferAttribute(arcPos, 3).setUsage(THREE.DynamicDrawUsage);
  arcGeo.setAttribute('position', arcAttr);
  const arcMat = new THREE.LineBasicMaterial({
    color: new THREE.Color(0.85, 0.94, 1.0).multiplyScalar(6.0),
    transparent: true,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
    fog: false,
    toneMapped: false,
  });
  const arcs = new THREE.LineSegments(arcGeo, arcMat);
  arcs.frustumCulled = false;
  arcs.renderOrder = 24;
  arcs.visible = false;

  scene.add(orbSprite, orbCore, arcs);
  let regen = 0;

  return {
    set(
      leftAnchor: THREE.Vector3,
      rightAnchor: THREE.Vector3,
      orbPos: THREE.Vector3,
      intensity: number,
      dt: number
    ): void {
      const k = U.clamp(intensity, 0, 1);
      if (k <= 0.01) {
        this.hide();
        return;
      }
      orbSprite.visible = true;
      orbCore.visible = true;
      arcs.visible = true;

      const s = U.lerp(0.6, 3.2, k) * (0.9 + Math.random() * 0.2);
      orbSprite.position.copy(orbPos);
      orbSprite.scale.set(s * 1.2, s * 0.95, 1);
      orbSprite.material.opacity = 0.45 + k * 0.55;
      orbSprite.material.rotation += dt * 4.5;

      orbCore.position.copy(orbPos);
      orbCore.scale.setScalar(s * 0.72);
      orbCore.material.opacity = 0.5 + k * 0.5;

      regen -= dt;
      if (regen <= 0) {
        regen = 0.035;
        let offset = 0;
        for (let b = 0; b < BOLTS; b++) {
          const from = b % 2 === 0 ? leftAnchor : rightAnchor;
          offset = writeBolt(arcPos, offset, from, orbPos, SEGS, 0.22 + k * 0.22);
        }
        arcAttr.needsUpdate = true;
      }
      arcMat.opacity = (0.45 + k * 0.55) * (Math.random() < 0.82 ? 1 : 0.35);
    },
    hide(): void {
      orbSprite.visible = false;
      orbCore.visible = false;
      arcs.visible = false;
      regen = 0;
    },
  };
})();

export interface WakeTrail {
  nodes: THREE.Vector3[];
  life: number;
  max: number;
  acc: number;
}

export const wakes: WakeTrail[] = [];
const FIRE_COLS: Array<[number, number, number]> = [
  [1.45, 0.36, 0.03],
  [1.85, 0.82, 0.08],
  [2.2, 1.85, 0.95],
];

export function startWake(nodes: THREE.Vector3[]): void {
  if (nodes.length > 2) wakes.push({ nodes, life: 4.4, max: 4.4, acc: 0 });
}

export function updateWakes(dt: number): void {
  for (let i = wakes.length - 1; i >= 0; i--) {
    const w = wakes[i];
    w.life -= dt;
    if (w.life <= 0) {
      wakes.splice(i, 1);
      continue;
    }
    const prog = 1 - w.life / w.max;
    const burn = prog * 0.96;
    const n = w.nodes.length;
    w.acc += dt;
    while (w.acc > 0.01) {
      w.acc -= 0.01;
      for (let e = 0; e < 3; e++) {
        const t = U.lerp(burn, 1, Math.pow(Math.random(), 1.4));
        const idx = Math.min(n - 1, Math.floor(t * n));
        const p = w.nodes[idx];
        const c = U.pick(FIRE_COLS);
        const k = 1 - prog * 0.55;
        flames.spawn(
          p.x + U.rand(-0.12, 0.12),
          p.y + U.rand(-0.08, 0.08),
          p.z + U.rand(-0.12, 0.12),
          U.rand(-0.3, 0.3),
          U.rand(1.0, 2.4),
          U.rand(-0.3, 0.3),
          U.rand(0.32, 0.68),
          U.rand(0.38, 0.74) * k,
          c[0],
          c[1],
          c[2],
          1.1,
          1.3,
          0.35
        );
      }
      if (Math.random() < 0.08) {
        const p = w.nodes[Math.min(n - 1, Math.floor(U.lerp(burn, 1, Math.random()) * n))];
        smoke.spawn(
          p.x,
          p.y + 0.4,
          p.z,
          U.rand(-0.3, 0.3),
          U.rand(0.8, 1.6),
          U.rand(-0.3, 0.3),
          U.rand(1.6, 2.6),
          U.rand(1.2, 2),
          0.16,
          0.15,
          0.15,
          0.3,
          0.6,
          2.2
        );
      }
    }
  }
}

// Headlight-reactive 3D rain
const RAIN_MAX = 3000;
const rainPos = new Float32Array(RAIN_MAX * 6);
const rainCol = new Float32Array(RAIN_MAX * 6);
const rainD = new Float32Array(RAIN_MAX * 4);
for (let i = 0; i < RAIN_MAX; i++) {
  rainD[i * 4] = U.rand(-45, 45);
  rainD[i * 4 + 1] = U.rand(0, 34);
  rainD[i * 4 + 2] = U.rand(-75, 10);
  rainD[i * 4 + 3] = U.rand(22, 31);
}
const rainGeo = new THREE.BufferGeometry();
const rainPA = new THREE.BufferAttribute(rainPos, 3).setUsage(THREE.DynamicDrawUsage);
const rainCA = new THREE.BufferAttribute(rainCol, 3).setUsage(THREE.DynamicDrawUsage);
rainGeo.setAttribute('position', rainPA);
rainGeo.setAttribute('color', rainCA);
const rainMat = new THREE.LineBasicMaterial({
  vertexColors: true,
  transparent: true,
  opacity: 0.55,
  depthWrite: false,
  blending: THREE.AdditiveBlending,
  toneMapped: false,
});
const rain = new THREE.LineSegments(rainGeo, rainMat);
rain.frustumCulled = false;
rain.renderOrder = 3;
scene.add(rain);

let rainCount = 2600;
export function setRainCount(count: number): void {
  rainCount = count;
}
export function getRainCount(): number {
  return rainCount;
}

export const rainLight = { on: false, x: 0, y: 0, z: 0, fx: 0, fy: 0, fz: 1, k: 0 };

export function updateRain(dt: number, level: number, lampCol: THREE.Color): void {
  const n = Math.floor(rainCount * U.clamp(level, 0, 1));
  rainGeo.setDrawRange(0, n * 2);
  rain.visible = n > 0;
  if (!n) return;
  const cx = camera.position.x;
  const cz = camera.position.z;
  const wind = 2.6;
  const streak = 0.034;
  const lr = lampCol.r;
  const lg = lampCol.g;
  const lb = lampCol.b;
  let splashes = 0;
  for (let i = 0; i < n; i++) {
    const d = i * 4;
    let x = rainD[d];
    let y = rainD[d + 1];
    let z = rainD[d + 2];
    const s = rainD[d + 3];
    y -= s * dt;
    x += wind * dt;
    if (y < 0) {
      if (splashes < 18 && z > -45 && Math.random() < 0.12) {
        splashes++;
        glow.spawn(
          cx + x,
          0.06,
          cz + z,
          U.rand(-0.6, 0.6),
          U.rand(0.8, 1.6),
          U.rand(-0.6, 0.6),
          0.16,
          0.12,
          0.6,
          0.7,
          0.85,
          -9,
          0,
          0
        );
      }
      y = 32 + Math.random() * 4;
      x = U.rand(-45, 45);
      z = U.rand(-75, 10);
    }
    if (x > 45) x -= 90;
    rainD[d] = x;
    rainD[d + 1] = y;
    rainD[d + 2] = z;
    const wx = cx + x;
    const wz = cz + z;
    let b = 0.09;
    let wr = 0;
    let wg = 0;
    let wb = 0;
    const ax = Math.abs(wx) - 13.4;
    if (ax > -6 && ax < 6) {
      const loc = (((30 - wz) % 28) + 28) % 28;
      const dz = Math.min(loc, 28 - loc);
      const u1 = (ax * ax + dz * dz) * 0.11111111;
      if (u1 < 6) {
        const lk = (1 / (1 + u1 + 0.5 * u1 * u1)) * (y < 9.3 ? 1.1 : 0.15);
        wr += lr * lk;
        wg += lg * lk;
        wb += lb * lk;
      }
    }
    if (rainLight.on) {
      const dx = wx - rainLight.x;
      const dy = y - rainLight.y;
      const dzz = wz - rainLight.z;
      const along = dx * rainLight.fx + dy * rainLight.fy + dzz * rainLight.fz;
      if (along > -1.5 && along < 26) {
        const d2 = dx * dx + dy * dy + dzz * dzz - along * along;
        const cone = 1 + along * 0.32;
        const u2 = d2 / (cone * cone);
        if (u2 < 6) {
          const hk = rainLight.k * (1 / (1 + u2 + 0.5 * u2 * u2)) * (1 - along / 28) * 2.2;
          wr += hk * 0.85;
          wg += hk * 0.95;
          wb += hk * 1.1;
        }
      }
    }
    const o = i * 6;
    rainPos[o] = wx;
    rainPos[o + 1] = y;
    rainPos[o + 2] = wz;
    rainPos[o + 3] = wx - wind * streak;
    rainPos[o + 4] = y + s * streak;
    rainPos[o + 5] = wz;
    const R = b * 0.8 + wr;
    const G2 = b * 0.9 + wg;
    const B = b + wb;
    rainCol[o] = R;
    rainCol[o + 1] = G2;
    rainCol[o + 2] = B;
    rainCol[o + 3] = R * 0.25;
    rainCol[o + 4] = G2 * 0.25;
    rainCol[o + 5] = B * 0.25;
  }
  rainPA.clearUpdateRanges();
  rainPA.addUpdateRange(0, n * 6);
  rainCA.clearUpdateRanges();
  rainCA.addUpdateRange(0, n * 6);
  rainPA.needsUpdate = true;
  rainCA.needsUpdate = true;
}
