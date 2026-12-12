import * as THREE from 'three';
import { additive, col } from './util';
import type { Island } from './Island';

export interface RouteSegment {
  from: Island;
  to: Island;
  uniforms: { uBase: { value: number }; uPulse: { value: number }; uReveal: { value: number } };
}

/** Spec §1.6: glowing routes I1 → I2 → I3 (endpoints above each island centre, which stays put while the island spins). */
export function createRoutes(scene: THREE.Scene, chain: Island[]): RouteSegment[] {
  const segments: RouteSegment[] = [];
  for (let i = 0; i < chain.length - 1; i++) {
    const a = chain[i];
    const b = chain[i + 1];
    const pa = a.basePosition.clone().add(new THREE.Vector3(0, 3.2, 0));
    const pb = b.basePosition.clone().add(new THREE.Vector3(0, 3.2, 0));
    const mid = pa.clone().add(pb).multiplyScalar(0.5).add(new THREE.Vector3(0, 6, 0));
    const curve = new THREE.QuadraticBezierCurve3(pa, mid, pb);
    const uniforms = {
      uA: { value: col(a.config.accent) },
      uB: { value: col(b.config.accent) },
      uBase: { value: 0.18 },
      uPulse: { value: -1 },
      uReveal: { value: 0 },
    };
    const tube = new THREE.Mesh(
      new THREE.TubeGeometry(curve, 96, 0.035, 6, false),
      new THREE.ShaderMaterial({
        ...additive,
        uniforms,
        vertexShader: /* glsl */ `
          varying vec2 vUv;
          void main() { vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }`,
        fragmentShader: /* glsl */ `
          uniform vec3 uA; uniform vec3 uB; uniform float uBase; uniform float uPulse; uniform float uReveal;
          varying vec2 vUv;
          void main() {
            if (vUv.x > uReveal) discard;
            vec3 c = mix(uA, uB, vUv.x);
            float p = 1.0 - smoothstep(0.0, 0.05, abs(vUv.x - uPulse));
            gl_FragColor = vec4(mix(c, vec3(0.91), p * 0.8), uBase + p * 0.7);
            #include <colorspace_fragment>
          }`,
      }),
    );
    tube.frustumCulled = false;
    scene.add(tube);
    segments.push({ from: a, to: b, uniforms });
  }
  return segments;
}
