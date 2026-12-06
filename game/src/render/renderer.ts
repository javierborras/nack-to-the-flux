import * as THREE from 'three';
import { EffectComposer } from 'three/examples/jsm/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/examples/jsm/postprocessing/RenderPass.js';
import { UnrealBloomPass } from 'three/examples/jsm/postprocessing/UnrealBloomPass.js';
import { ShaderPass } from 'three/examples/jsm/postprocessing/ShaderPass.js';
import { OutputPass } from 'three/examples/jsm/postprocessing/OutputPass.js';
import { LORE_CONFIG } from '../config/lore.config';
import { V3 } from '../core/math';
import { PARAMS } from '../core/params';
import { $ } from '../ui/dom';

export const canvas = $('gl') as HTMLCanvasElement;
export const fx = $('hudfx') as HTMLCanvasElement;
export const fxc = fx.getContext('2d')!;

let rendererInstance: THREE.WebGLRenderer;
try {
  rendererInstance = new THREE.WebGLRenderer({
    canvas,
    antialias: false,
    powerPreference: 'high-performance',
    stencil: false,
  });
} catch (e) {
  const b = document.getElementById('bootMsg');
  if (b) {
    b.textContent = LORE_CONFIG.bootScreen.webglFailMsg;
    b.style.color = '#ff9aa8';
  }
  throw e;
}

export const renderer = rendererInstance;
renderer.outputColorSpace = THREE.SRGBColorSpace;
renderer.toneMapping = THREE.ACESFilmicToneMapping;
renderer.toneMappingExposure = PARAMS.exposure;
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = THREE.PCFSoftShadowMap;

export const isWebGL2 = renderer.capabilities.isWebGL2;

export const viewport = {
  W: window.innerWidth,
  H: window.innerHeight,
  DPR: 1,
  maxDpr: 2,
  dprScale: 1,
  useComposer: true,
  fxDpr: 1,
};

export const scene = new THREE.Scene();
scene.fog = new THREE.FogExp2(0x0c1628, 0.011);

export const camera = new THREE.PerspectiveCamera(50, viewport.W / viewport.H, 0.1, 900);
camera.position.set(0, 6.5, 24);
export const CAM_BASE = V3(0, 6.5, 24);
export const LOOK_BASE = V3(0, 7, -14);
export const camLook = LOOK_BASE.clone();

// Fixed reference camera: defines playable volume without inheriting shake or parallax
export const gameCam = camera.clone();
gameCam.position.copy(CAM_BASE);
gameCam.lookAt(LOOK_BASE);
gameCam.updateMatrixWorld(true);

export const FilmShader = {
  uniforms: {
    tDiffuse: { value: null },
    uTime: { value: 0 },
    uGrain: { value: PARAMS.grain },
    uVig: { value: 0.55 },
    uAberr: { value: 0.0035 },
    uGrade: { value: new THREE.Vector3(1, 1, 1) },
  },
  vertexShader: /* glsl */ `
    varying vec2 vUv;
    void main() { vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }`,
  fragmentShader: /* glsl */ `
    uniform sampler2D tDiffuse;
    uniform float uTime, uGrain, uVig, uAberr;
    uniform vec3 uGrade;
    varying vec2 vUv;
    void main() {
      vec2 c = vUv - 0.5;
      float r = dot(c, c);
      vec2 off = c * uAberr * (1.0 + r * 4.0);
      vec3 col;
      col.r = texture2D(tDiffuse, vUv + off).r;
      col.g = texture2D(tDiffuse, vUv).g;
      col.b = texture2D(tDiffuse, vUv - off).b;
      col *= uGrade;
      col *= 1.0 - uVig * smoothstep(0.08, 0.72, r * 1.7);
      float n = fract(sin(dot(vUv * vec2(1931.0, 1069.0) + fract(uTime * 7.31) * 113.0, vec2(12.9898, 78.233))) * 43758.5453);
      col += (n - 0.5) * uGrain * (0.35 + col);
      gl_FragColor = vec4(max(col, 0.0), 1.0);
    }`,
};

const rt = new THREE.WebGLRenderTarget(viewport.W, viewport.H, {
  type: THREE.HalfFloatType,
  samples: isWebGL2 ? 4 : 0,
});

export const composer = new EffectComposer(renderer, rt);
export const bloomPass = new UnrealBloomPass(
  new THREE.Vector2(viewport.W, viewport.H),
  PARAMS.bloom,
  0.55,
  0.86
);
export const filmPass = new ShaderPass(FilmShader);
composer.addPass(new RenderPass(scene, camera));
composer.addPass(bloomPass);
composer.addPass(filmPass);
composer.addPass(new OutputPass());
