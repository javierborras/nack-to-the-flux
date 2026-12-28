import * as THREE from 'three';
import { type EraConfig } from '../config/lore.config';
import type { ILandscapeModule } from '../core/contracts';
import { U } from '../core/math';
import { BASE_ERA } from '../core/state';
import { createHillValley1985Landscape } from './landscapes/hillValley1985';
import { createHillValley1985AltLandscape } from './landscapes/hillValley1985Alt';
import { createHillValley2015Landscape } from './landscapes/hillValley2015';
import { createWestern1885Landscape } from './landscapes/western1885';
import { renderer, scene } from './renderer';
import { BACKDROPS, TEX } from './textures';

export interface EnvPaletteColors {
  skyTop: THREE.Color;
  skyBot: THREE.Color;
  fog: THREE.Color;
  lamp: THREE.Color;
}

const SKY_VS = /* glsl */ `
  varying vec3 vDir;
  void main() { vDir = normalize(position); gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }`;

const SKY_FS = /* glsl */ `
  uniform vec3 uTop; uniform vec3 uBot; uniform vec3 uGlow; uniform vec3 uFog; uniform float uFlash;
  varying vec3 vDir;
  void main() {
    float h = vDir.y;
    float t = smoothstep(-0.04, 0.55, h);
    vec3 c = mix(uBot, uTop, pow(t, 0.7));
    c += uGlow * exp(-abs(h) * 9.0) * 0.6;
    c = mix(uFog, c, smoothstep(-0.03, 0.10, h));
    c += vec3(0.55, 0.65, 1.0) * uFlash * (0.4 + t);
    gl_FragColor = vec4(c, 1.0);
    #include <tonemapping_fragment>
    #include <colorspace_fragment>
  }`;

export const skyU = {
  uTop: { value: new THREE.Color(0x040914) },
  uBot: { value: new THREE.Color(0x182b47) },
  uGlow: { value: new THREE.Color(0x000000) },
  uFog: { value: new THREE.Color(0x0e1a2e) },
  uFlash: { value: 0 },
};

export const sky = new THREE.Mesh(
  new THREE.SphereGeometry(600, 32, 16),
  new THREE.ShaderMaterial({
    uniforms: skyU,
    vertexShader: SKY_VS,
    fragmentShader: SKY_FS,
    side: THREE.BackSide,
    depthWrite: false,
    fog: false,
  })
);
sky.renderOrder = -10;
scene.add(sky);

export const starsMat = new THREE.PointsMaterial({
  color: 0xe6ecff,
  size: 1.6,
  sizeAttenuation: false,
  transparent: true,
  opacity: 0,
  depthWrite: false,
  fog: false,
});

{
  const n = 700;
  const p = new Float32Array(n * 3);
  for (let i = 0; i < n; i++) {
    const th = Math.random() * Math.PI * 2;
    const ph = U.rand(0.12, 1.45);
    p[i * 3] = Math.cos(th) * Math.cos(ph) * 560;
    p[i * 3 + 1] = Math.sin(ph) * 560;
    p[i * 3 + 2] = Math.sin(th) * Math.cos(ph) * 560;
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.BufferAttribute(p, 3));
  const stars = new THREE.Points(g, starsMat);
  stars.renderOrder = -9;
  sky.add(stars);
}

export const backdropMat = new THREE.MeshBasicMaterial({
  map: BACKDROPS[BASE_ERA],
  transparent: true,
  depthWrite: false,
  fog: false,
});

export const backdrop = new THREE.Mesh(new THREE.PlaneGeometry(1100, 275), backdropMat);
backdrop.position.set(0, 128, -480);
backdrop.renderOrder = -8;
scene.add(backdrop);

export const world = new THREE.Group();
scene.add(world);
const cityLandscape = new THREE.Group();
world.add(cityLandscape);
const dummy = new THREE.Object3D();

// Wet asphalt with specular puddles
export const roadMat = new THREE.MeshStandardMaterial({
  color: 0x9aa0aa,
  map: TEX.asphalt,
  roughnessMap: TEX.puddles,
  roughness: 0.8,
  metalness: 0.05,
  envMapIntensity: 1.4,
});
const road = new THREE.Mesh(new THREE.PlaneGeometry(30, 700), roadMat);
road.rotation.x = -Math.PI / 2;
road.position.set(0, 0, -300);
road.receiveShadow = true;
cityLandscape.add(road);

const groundMat = new THREE.MeshStandardMaterial({ color: 0x14161b, roughness: 0.92, metalness: 0 });
const ground = new THREE.Mesh(new THREE.PlaneGeometry(1600, 1600), groundMat);
ground.rotation.x = -Math.PI / 2;
ground.position.set(0, -0.03, -400);
cityLandscape.add(ground);

const curbMat = new THREE.MeshStandardMaterial({
  color: 0x3a3d44,
  roughness: 0.8,
  metalness: 0.05,
  envMapIntensity: 0.6,
});
[-1, 1].forEach((s) => {
  const walk = new THREE.Mesh(new THREE.BoxGeometry(8, 0.24, 700), curbMat);
  walk.position.set(s * 19, 0.12, -300);
  walk.receiveShadow = true;
  cityLandscape.add(walk);
});

const lineMatW = new THREE.MeshStandardMaterial({ color: 0xd8dde4, roughness: 0.55, metalness: 0 });
const lineMatY = new THREE.MeshStandardMaterial({ color: 0xd9a520, roughness: 0.55, metalness: 0 });
{
  const dashes = new THREE.InstancedMesh(new THREE.PlaneGeometry(0.16, 3.2), lineMatW, 160);
  let k = 0;
  for (let z = 40; z > -640 && k < 160; z -= 9) {
    [-5, 5].forEach((x) => {
      if (k >= 160) return;
      dummy.position.set(x, 0.012, z);
      dummy.rotation.set(-Math.PI / 2, 0, 0);
      dummy.updateMatrix();
      dashes.setMatrixAt(k++, dummy.matrix);
    });
  }
  dashes.count = k;
  dashes.receiveShadow = true;
  cityLandscape.add(dashes);
  [-0.2, 0.2].forEach((x) => {
    const l = new THREE.Mesh(new THREE.PlaneGeometry(0.13, 700), lineMatY);
    l.rotation.x = -Math.PI / 2;
    l.position.set(x, 0.012, -300);
    l.receiveShadow = true;
    cityLandscape.add(l);
  });
}

// Instanced streetlamps + light pools + elongated wet reflections
const lampPosts: Array<{ x: number; z: number; s: number }> = [];
for (let z = 30; z > -600; z -= 28) {
  [-1, 1].forEach((s) => lampPosts.push({ x: s * 15.6, z, s }));
}
export const poleMat = new THREE.MeshStandardMaterial({ color: 0x1b1f27, metalness: 0.8, roughness: 0.35 });
export const bulbMat = new THREE.MeshBasicMaterial({ color: 0xffffff, toneMapped: false });
export const poolMat = new THREE.MeshBasicMaterial({
  map: TEX.pool,
  transparent: true,
  opacity: 0.2,
  blending: THREE.AdditiveBlending,
  depthWrite: false,
});
export const reflMat = new THREE.MeshBasicMaterial({
  map: TEX.reflect,
  transparent: true,
  opacity: 0.35,
  blending: THREE.AdditiveBlending,
  depthWrite: false,
});

{
  const n = lampPosts.length;
  const poles = new THREE.InstancedMesh(new THREE.CylinderGeometry(0.1, 0.15, 9.5, 8), poleMat, n);
  const arms = new THREE.InstancedMesh(new THREE.BoxGeometry(2.4, 0.1, 0.1), poleMat, n);
  const heads = new THREE.InstancedMesh(new THREE.BoxGeometry(0.9, 0.18, 0.42), poleMat, n);
  const bulbs = new THREE.InstancedMesh(new THREE.BoxGeometry(0.72, 0.05, 0.3), bulbMat, n);
  const pools = new THREE.InstancedMesh(new THREE.PlaneGeometry(10, 10), poolMat, n);
  const refl = new THREE.InstancedMesh(new THREE.PlaneGeometry(1.8, 17), reflMat, n);
  lampPosts.forEach((L, i) => {
    const hx = L.x - L.s * 2.2;
    dummy.rotation.set(0, 0, 0);
    dummy.position.set(L.x, 4.75, L.z);
    dummy.updateMatrix();
    poles.setMatrixAt(i, dummy.matrix);
    dummy.position.set(L.x - L.s * 1.15, 9.42, L.z);
    dummy.updateMatrix();
    arms.setMatrixAt(i, dummy.matrix);
    dummy.position.set(hx, 9.36, L.z);
    dummy.updateMatrix();
    heads.setMatrixAt(i, dummy.matrix);
    dummy.position.set(hx, 9.25, L.z);
    dummy.updateMatrix();
    bulbs.setMatrixAt(i, dummy.matrix);
    dummy.rotation.set(-Math.PI / 2, 0, 0);
    dummy.position.set(hx, 0.03, L.z);
    dummy.updateMatrix();
    pools.setMatrixAt(i, dummy.matrix);
    dummy.position.set(hx, 0.035, L.z + 8.5);
    dummy.updateMatrix();
    refl.setMatrixAt(i, dummy.matrix);
  });
  poles.castShadow = false;
  cityLandscape.add(poles, arms, heads, bulbs, pools, refl);
}

// Instanced buildings with world-space window UVs
export const buildingMat = new THREE.MeshStandardMaterial({
  color: 0xffffff,
  roughness: 0.55,
  metalness: 0.45,
  emissive: 0xbfe1ff,
  emissiveMap: TEX.windows,
  emissiveIntensity: 1.5,
  envMapIntensity: 0.7,
});
buildingMat.onBeforeCompile = (sh) => {
  sh.vertexShader = sh.vertexShader
    .replace('#include <common>', '#include <common>\nvarying vec3 vBW;\nvarying vec3 vBN;')
    .replace(
      '#include <project_vertex>',
      `#include <project_vertex>
        vec4 bw = vec4(transformed, 1.0);
        vec3 bn = objectNormal;
        #ifdef USE_INSTANCING
          bw = instanceMatrix * bw;
          bn = mat3(instanceMatrix) * bn;
        #endif
        bw = modelMatrix * bw;
        vBW = bw.xyz;
        vBN = normalize(mat3(modelMatrix) * bn);`
    );
  sh.fragmentShader = sh.fragmentShader
    .replace('#include <common>', '#include <common>\nvarying vec3 vBW;\nvarying vec3 vBN;')
    .replace(
      '#include <emissivemap_fragment>',
      `
        vec3 an = abs(vBN);
        vec2 wuv = an.x > 0.5 ? vBW.zy : vBW.xy;
        vec4 emissiveColor = texture2D(emissiveMap, wuv * vec2(1.0 / 16.0, 1.0 / 14.0));
        float sideMask = step(an.y, 0.5);
        float lobby = smoothstep(2.5, 4.0, vBW.y);
        totalEmissiveRadiance *= emissiveColor.rgb * sideMask * lobby;`
    );
};

export const aviationMat = new THREE.MeshBasicMaterial({
  color: new THREE.Color(0xff3b3b).multiplyScalar(4),
  toneMapped: false,
});

{
  const list: Array<{ x: number; z: number; w: number; d: number; h: number }> = [];
  [-1, 1].forEach((s) => {
    [0, 1].forEach((rowI) => {
      let z = 40;
      while (z > -620) {
        const w = U.rand(10, 22);
        const d = U.rand(10, 20);
        let h = U.rand(12, 50) + rowI * 15;
        if (Math.random() < 0.12) h = U.rand(70, 115);
        const x = s * (25 + rowI * 30 + w / 2 + U.rand(0, 4));
        list.push({ x, z: z - d / 2, w, d, h });
        z -= d + U.rand(2, 7);
      }
    });
  });
  const bm = new THREE.InstancedMesh(new THREE.BoxGeometry(1, 1, 1), buildingMat, list.length);
  const tall = list.filter((b) => b.h > 48);
  const av = new THREE.InstancedMesh(
    new THREE.SphereGeometry(0.35, 8, 8),
    aviationMat,
    Math.max(1, tall.length)
  );
  const col = new THREE.Color();
  list.forEach((b, i) => {
    dummy.rotation.set(0, 0, 0);
    dummy.position.set(b.x, b.h / 2, b.z);
    dummy.scale.set(b.w, b.h, b.d);
    dummy.updateMatrix();
    bm.setMatrixAt(i, dummy.matrix);
    col.setHSL(U.rand(0.58, 0.64), U.rand(0.08, 0.2), U.rand(0.07, 0.14));
    bm.setColorAt(i, col);
  });
  tall.forEach((b, i) => {
    dummy.scale.set(1, 1, 1);
    dummy.position.set(b.x, b.h + 0.6, b.z);
    dummy.updateMatrix();
    av.setMatrixAt(i, dummy.matrix);
  });
  av.count = tall.length;
  dummy.scale.set(1, 1, 1);
  cityLandscape.add(bm, av);
}

// Era-specific 3D landscapes built lazily on first visit and cached (OCP registry)
const landscapeFactories: Partial<Record<string, () => ILandscapeModule>> = {
  canyon_viaduct: createWestern1885Landscape,
  commercial_plaza: createHillValley1985Landscape,
  dystopian_casino: createHillValley1985AltLandscape,
  elevated_neon: createHillValley2015Landscape,
};

const eraLandscapes: Partial<Record<string, ILandscapeModule>> = {};

let activeLandscape: ILandscapeModule | null = null;

/** Registers a custom landscape factory for an era landmarkType (Open/Closed). */
export function registerLandscape(landmarkType: string, factory: () => ILandscapeModule): void {
  landscapeFactories[landmarkType] = factory;
}

export function setActiveLandscape(landmarkType: EraConfig['landmarkType']): void {
  let matched = eraLandscapes[landmarkType] ?? null;
  if (!matched) {
    const factory = landscapeFactories[landmarkType];
    if (factory) {
      matched = factory();
      matched.group.visible = false;
      world.add(matched.group);
      eraLandscapes[landmarkType] = matched;
    }
  }
  for (const landscape of Object.values(eraLandscapes)) {
    if (landscape) landscape.group.visible = landscape === matched;
  }
  cityLandscape.visible = !matched;
  activeLandscape = matched;
}

export function updateActiveLandscape(dt: number, t: number): void {
  if (!world.visible) return;
  activeLandscape?.update?.(dt, t);
}

// PMREM environment map regenerated per era
const pmrem = new THREE.PMREMGenerator(renderer);
const envScene = new THREE.Scene();
const envU = {
  uTop: { value: new THREE.Color() },
  uBot: { value: new THREE.Color() },
  uGlow: { value: new THREE.Color() },
  uFog: { value: new THREE.Color() },
  uFlash: { value: 0 },
};
envScene.add(
  new THREE.Mesh(
    new THREE.SphereGeometry(50, 32, 16),
    new THREE.ShaderMaterial({ uniforms: envU, vertexShader: SKY_VS, fragmentShader: SKY_FS, side: THREE.BackSide })
  )
);
const envStripMat = new THREE.MeshBasicMaterial({ color: 0xffffff, side: THREE.DoubleSide });
for (let i = 0; i < 8; i++) {
  const a = (i / 8) * Math.PI * 2;
  const m = new THREE.Mesh(new THREE.PlaneGeometry(U.rand(6, 14), U.rand(0.6, 1.6)), envStripMat);
  m.position.set(Math.cos(a) * 30, U.rand(6, 18), Math.sin(a) * 30);
  m.lookAt(0, 8, 0);
  envScene.add(m);
}
const envTopMat = new THREE.MeshBasicMaterial({ color: 0x9fb8d8, side: THREE.DoubleSide });
const envTop = new THREE.Mesh(
  new THREE.PlaneGeometry(26, 6),
  envTopMat
);
envTop.position.set(0, 40, 0);
envTop.rotation.x = Math.PI / 2;
envScene.add(envTop);

const pmremCache = new Map<string, THREE.WebGLRenderTarget>();
let envRT: THREE.WebGLRenderTarget | null = null;
let envRTIsCached = false;
let cosmicEnvActive = false;

// Pre-bake dark cosmic PMREM once at init to avoid daylight reflections washing out the train
envU.uTop.value.setHex(0x050a1c);
envU.uBot.value.setHex(0x101c3d);
envU.uGlow.value.setHex(0x3a2470);
envU.uFog.value.setHex(0x091024);
envStripMat.color.setHex(0x7fd8ff).multiplyScalar(1.9);
envTopMat.color.setHex(0xffd6a0);
const cosmicEnvRT: THREE.WebGLRenderTarget = pmrem.fromScene(envScene, 0.035);
envTopMat.color.setHex(0x9fb8d8);

export function setCosmicEnvironment(active: boolean): void {
  cosmicEnvActive = active;
  scene.environment = active ? cosmicEnvRT.texture : (envRT?.texture ?? null);
}

export function rebuildEnv(pal: EnvPaletteColors, cacheKey?: string): void {
  if (cacheKey) {
    const cached = pmremCache.get(cacheKey);
    if (cached) {
      if (!cosmicEnvActive) scene.environment = cached.texture;
      if (envRT && !envRTIsCached) envRT.dispose();
      envRT = cached;
      envRTIsCached = true;
      return;
    }
  }
  const skyLum = 0.2126 * pal.skyBot.r + 0.7152 * pal.skyBot.g + 0.0722 * pal.skyBot.b;
  const dayScale = U.lerp(1.0, 0.58, U.clamp((skyLum - 0.15) / 0.55, 0, 1));
  const stripScale = U.lerp(1.0, 0.65, U.clamp((skyLum - 0.15) / 0.55, 0, 1));
  envU.uTop.value.copy(pal.skyTop).multiplyScalar(2.2 * dayScale);
  envU.uBot.value.copy(pal.skyBot).multiplyScalar(1.6 * dayScale);
  envU.uGlow.value.copy(pal.lamp).multiplyScalar(0.35 * dayScale);
  envU.uFog.value.copy(pal.fog).multiplyScalar(1.4 * dayScale);
  envStripMat.color.copy(pal.lamp).multiplyScalar(2.4 * stripScale);
  const next = pmrem.fromScene(envScene, 0.035);
  if (cacheKey) pmremCache.set(cacheKey, next);
  if (!cosmicEnvActive) scene.environment = next.texture;
  if (envRT && !envRTIsCached) envRT.dispose();
  envRT = next;
  envRTIsCached = Boolean(cacheKey);
}

const nextFrame = (): Promise<void> => new Promise((resolve) => requestAnimationFrame(() => resolve()));

/**
 * Pre-builds all era landscapes, bakes every era PMREM environment cubemap, and compiles
 * shaders once during boot so era transitions in the intro and gameplay never freeze.
 */
export async function prewarmWorldAsync(
  eras: readonly EraConfig[],
  cam: THREE.Camera,
  onProgress?: (step: number, total: number) => void
): Promise<void> {
  const keys = Object.keys(landscapeFactories);
  const total = keys.length + eras.length + 1;
  let step = 0;

  for (let i = 0; i < keys.length; i++) {
    const key = keys[i];
    if (!eraLandscapes[key]) {
      const factory = landscapeFactories[key];
      if (factory) {
        const built = factory();
        built.group.visible = false;
        world.add(built.group);
        eraLandscapes[key] = built;
      }
    }
    step++;
    onProgress?.(step, total);
    await nextFrame();
  }

  const prePal: EnvPaletteColors = {
    skyTop: new THREE.Color(),
    skyBot: new THREE.Color(),
    fog: new THREE.Color(),
    lamp: new THREE.Color(),
  };
  for (let i = 0; i < eras.length; i++) {
    const pal = eras[i].palette;
    prePal.skyTop.set(pal.skyTop);
    prePal.skyBot.set(pal.skyBot);
    prePal.fog.set(pal.fog);
    prePal.lamp.set(pal.lamp);
    rebuildEnv(prePal, eras[i].id);
    step++;
    onProgress?.(step, total);
    await nextFrame();
  }

  const prevCityVis = cityLandscape.visible;
  cityLandscape.visible = true;
  for (const landscape of Object.values(eraLandscapes)) {
    if (landscape) landscape.group.visible = true;
  }
  renderer.compile(scene, cam);
  cityLandscape.visible = prevCityVis;
  for (const landscape of Object.values(eraLandscapes)) {
    if (landscape) landscape.group.visible = landscape === activeLandscape;
  }
  onProgress?.(total, total);
  await nextFrame();
}
