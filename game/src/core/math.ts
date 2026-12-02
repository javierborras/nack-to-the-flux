import * as THREE from 'three';

/** Frame-rate independent math and easing utilities. */
export const U = {
  clamp: (v: number, a: number, b: number): number => Math.max(a, Math.min(b, v)),
  lerp: (a: number, b: number, t: number): number => a + (b - a) * t,
  damp: (a: number, b: number, l: number, dt: number): number => a + (b - a) * (1 - Math.exp(-l * dt)),
  rand: (a: number, b: number): number => a + Math.random() * (b - a),
  pick: <T>(arr: readonly T[]): T => arr[(Math.random() * arr.length) | 0],
  easeInOut: (t: number): number => (t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2),
  easeOutBack: (t: number): number => {
    const c1 = 1.70158;
    const c3 = c1 + 1;
    return 1 + c3 * Math.pow(t - 1, 3) + c1 * Math.pow(t - 1, 2);
  },
  wrap: (a: number): number => {
    while (a > Math.PI) a -= Math.PI * 2;
    while (a < -Math.PI) a += Math.PI * 2;
    return a;
  },
};

export const hash1 = (n: number): number => {
  const s = Math.sin(n * 127.1 + 311.7) * 43758.5453;
  return s - Math.floor(s);
};

export const noise1 = (x: number): number => {
  const i = Math.floor(x);
  const f = x - i;
  const u = f * f * (3 - 2 * f);
  return U.lerp(hash1(i), hash1(i + 1), u) * 2 - 1;
};

export const V3 = (x = 0, y = 0, z = 0): THREE.Vector3 => new THREE.Vector3(x, y, z);

export const reducedMotion = !!(
  typeof window !== 'undefined' &&
  window.matchMedia &&
  window.matchMedia('(prefers-reduced-motion: reduce)').matches
);

export const $ = (id: string): HTMLElement => document.getElementById(id)!;
