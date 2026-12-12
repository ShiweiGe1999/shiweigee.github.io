import * as THREE from 'three';

/** Seeded PRNG so every refresh grows the same islands (spec rule 4). */
export function mulberry32(seed: number): () => number {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export const SEED = 2026;
export const DEG = Math.PI / 180;
export const TAU = Math.PI * 2;

export const easeInOutCubic = (t: number) => (t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2);
export const easeInOutSine = (t: number) => -(Math.cos(Math.PI * t) - 1) / 2;
export const clamp01 = (t: number) => Math.min(1, Math.max(0, t));

/** Linear-space colour for shader uniforms (inputs are sRGB hex). */
export const col = (hex: string) => new THREE.Color(hex);

/** Shared per-frame state passed to every island. */
export interface FrameCtx {
  dt: number;
  /** Seconds since start (wall clock, frozen under reduced motion). */
  time: number;
  camera: THREE.PerspectiveCamera;
  reduced: boolean;
}

/** Glow shell used by halos, trails and routes. */
export const additive = {
  transparent: true,
  depthWrite: false,
  blending: THREE.AdditiveBlending,
} as const;
