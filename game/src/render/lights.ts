import * as THREE from 'three';
import { scene } from './renderer';

/**
 * Constant light budget: 3 scene lights here + 2 fixed vehicle lights = 5 total.
 * Never add or remove lights at runtime to avoid shader recompilation hitches.
 */
export const hemi = new THREE.HemisphereLight(0x3e5272, 0x0a0c12, 0.9);
scene.add(hemi);

export const moon = new THREE.DirectionalLight(0xb8cfff, 0.9);
moon.position.set(-40, 80, 10);
moon.target.position.set(0, 0, -15);
moon.castShadow = true;
moon.shadow.mapSize.set(2048, 2048);
moon.shadow.camera.left = -45;
moon.shadow.camera.right = 45;
moon.shadow.camera.top = 45;
moon.shadow.camera.bottom = -45;
moon.shadow.camera.near = 1;
moon.shadow.camera.far = 200;
moon.shadow.bias = -0.0004;
moon.shadow.normalBias = 0.03;
scene.add(moon, moon.target);

export const fxLight = new THREE.PointLight(0x9fd8ff, 0, 60, 1.6);
scene.add(fxLight);

let fxLightK = 0;

export function pulseLight(pos: THREE.Vector3, color: THREE.ColorRepresentation, k: number): void {
  fxLight.position.copy(pos);
  fxLight.color.set(color);
  fxLightK = Math.max(fxLightK, k);
}

export function updateFxLight(dt: number): void {
  fxLightK *= Math.exp(-9 * dt);
  fxLight.intensity = fxLightK;
}
