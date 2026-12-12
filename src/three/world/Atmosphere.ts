import * as THREE from 'three';
import { mulberry32, SEED, TAU } from './util';

/** Spec §1.7: void, gradient dome, fog, stars, base lights. */
export function createAtmosphere(scene: THREE.Scene, starCount: number, dpr: { value: number }) {
  scene.background = new THREE.Color('#07080B');
  scene.fog = new THREE.FogExp2('#07080B', 0.016);

  const dome = new THREE.Mesh(
    new THREE.SphereGeometry(200, 32, 16),
    new THREE.ShaderMaterial({
      side: THREE.BackSide,
      depthWrite: false,
      uniforms: { uTop: { value: new THREE.Color('#0B0D16') }, uBottom: { value: new THREE.Color('#07080B') } },
      vertexShader: /* glsl */ `
        varying float vY;
        void main() { vY = normalize(position).y; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }`,
      fragmentShader: /* glsl */ `
        uniform vec3 uTop; uniform vec3 uBottom; varying float vY;
        void main() {
          gl_FragColor = vec4(mix(uBottom, uTop, smoothstep(-0.1, 0.6, vY)), 1.0);
          #include <colorspace_fragment>
        }`,
    }),
  );
  dome.renderOrder = -10;
  scene.add(dome);

  const rand = mulberry32(SEED + 99);
  const pos = new Float32Array(starCount * 3);
  const size = new Float32Array(starCount);
  const alpha = new Float32Array(starCount);
  for (let i = 0; i < starCount; i++) {
    const u = rand() * 2 - 1;
    const t = rand() * TAU;
    const s = Math.sqrt(1 - u * u);
    pos.set([Math.cos(t) * s * 120, u * 120, Math.sin(t) * s * 120], i * 3);
    size[i] = 0.5 + rand() * 0.7;
    alpha[i] = 0.15 + rand() * 0.3;
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  geo.setAttribute('aSize', new THREE.BufferAttribute(size, 1));
  geo.setAttribute('aAlpha', new THREE.BufferAttribute(alpha, 1));
  const stars = new THREE.Points(
    geo,
    new THREE.ShaderMaterial({
      transparent: true,
      depthWrite: false,
      uniforms: { uDpr: dpr },
      vertexShader: /* glsl */ `
        attribute float aSize; attribute float aAlpha; uniform float uDpr; varying float vA;
        void main() {
          vA = aAlpha;
          gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
          gl_PointSize = max(1.0, aSize * uDpr);
        }`,
      fragmentShader: /* glsl */ `
        varying float vA;
        void main() {
          vec2 c = gl_PointCoord - 0.5;
          if (dot(c, c) > 0.25) discard;
          gl_FragColor = vec4(1.0, 1.0, 1.0, vA);
          #include <colorspace_fragment>
        }`,
    }),
  );
  stars.frustumCulled = false;
  scene.add(stars);

  scene.add(new THREE.HemisphereLight('#9FB4D9', '#07080B', 0.35));
  const key = new THREE.DirectionalLight('#E6EEFF', 1.2);
  key.position.set(6, 10, 8);
  scene.add(key);

  return { stars, fog: scene.fog as THREE.FogExp2 };
}
