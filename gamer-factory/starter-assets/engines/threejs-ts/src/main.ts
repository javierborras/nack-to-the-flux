import * as THREE from 'three';
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';

const errors: string[] = [];
let mode: 'BOOT' | 'PLAYING' | 'PAUSED' = 'BOOT';
let score = 0;

const canvas = document.getElementById('gl') as HTMLCanvasElement;
const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, powerPreference: 'high-performance' });
renderer.outputColorSpace = THREE.SRGBColorSpace;
renderer.toneMapping = THREE.ACESFilmicToneMapping;

const scene = new THREE.Scene();
scene.background = new THREE.Color(0x070b14);

const camera = new THREE.PerspectiveCamera(50, window.innerWidth / window.innerHeight, 0.1, 200);
camera.position.set(0, 2.5, 6);
camera.lookAt(0, 0.5, 0);

const hemi = new THREE.HemisphereLight(0xaad4ff, 0x101824, 1.0);
const key = new THREE.DirectionalLight(0xffffff, 1.4);
key.position.set(4, 8, 5);
scene.add(hemi, key);

const boxGeo = new THREE.BoxGeometry(1, 1, 1);
const boxMat = new THREE.MeshStandardMaterial({ color: 0x5fd4ff, roughness: 0.35 });
const player = new THREE.Mesh(boxGeo, boxMat);
player.position.y = 0.5;
scene.add(player);

export const gltfLoader = new GLTFLoader();

function resize(): void {
  const w = window.innerWidth;
  const h = window.innerHeight;
  const dpr = Math.min(window.devicePixelRatio || 1, 2);
  renderer.setPixelRatio(dpr);
  renderer.setSize(w, h, false);
  camera.aspect = w / Math.max(1, h);
  camera.updateProjectionMatrix();
}

export function disposeScene(): void {
  scene.traverse((obj) => {
    if (obj instanceof THREE.Mesh) {
      obj.geometry.dispose();
      const mats = Array.isArray(obj.material) ? obj.material : [obj.material];
      for (const m of mats) m.dispose();
    }
  });
  renderer.dispose();
}

window.addEventListener('resize', resize);
window.addEventListener('error', (e) => errors.push(e.message));
resize();

mode = 'PLAYING';
let last = 0;
function frame(ts: number): void {
  requestAnimationFrame(frame);
  const now = ts / 1000;
  const dt = last ? Math.min(0.05, now - last) : 0.016;
  last = now;

  if (mode === 'PLAYING') {
    player.rotation.y += dt * 1.2;
  }
  renderer.render(scene, camera);
}
requestAnimationFrame(frame);

(window as unknown as { render_game_to_text: () => string }).render_game_to_text = () =>
  JSON.stringify({
    state: mode,
    player: { x: +player.position.x.toFixed(2), y: +player.position.y.toFixed(2), z: +player.position.z.toFixed(2) },
    entities: { count: scene.children.length },
    score: { current: score },
    errors,
  });
