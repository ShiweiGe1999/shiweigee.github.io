import * as THREE from 'three';
import { additive, col, mulberry32 } from './util';

/** Top surface height of every island base (local Y). */
export const TOP_Y = 0.45;
export const HALO_MAX = 0.22; // bound to the contrast maths in spec §2.3, never raise

export interface IslandBase {
  /** Floats and stays upright; holds the halo, light, label anchors. */
  root: THREE.Group;
  /** Slowly spins; holds the rock and the island's own content. */
  spin: THREE.Group;
  halo: THREE.Mesh;
  haloUniforms: { uColor: { value: THREE.Color }; uAlpha: { value: number } };
  emberUniforms: { uTime: { value: number }; uColor: { value: THREE.Color }; uDim: { value: number } };
  rimMaterial: THREE.LineBasicMaterial;
}

function hash3(x: number, y: number, z: number): number {
  const s = Math.sin(x * 127.1 + y * 311.7 + z * 74.7) * 43758.5453;
  return s - Math.floor(s);
}

/** Spec §1.2: bevelled 7-sided dark rock + rubble cone + accent rim + embers + halo. */
export function createIslandBase(accent: string, seed: number): IslandBase {
  const root = new THREE.Group();
  const spin = new THREE.Group();
  root.add(spin);
  const rand = mulberry32(seed);
  const rotation = rand() * Math.PI;

  const top = new THREE.Mesh(
    new THREE.CylinderGeometry(4.0, 3.6, 0.9, 7, 1),
    new THREE.MeshStandardMaterial({ color: '#12141B', roughness: 0.82, metalness: 0.08, flatShading: true }),
  );
  top.rotation.y = rotation;
  spin.add(top);

  const coneGeo = new THREE.ConeGeometry(3.6, 4.2, 7, 3);
  const pos = coneGeo.attributes.position as THREE.BufferAttribute;
  for (let i = 0; i < pos.count; i++) {
    const x = pos.getX(i);
    const y = pos.getY(i);
    const z = pos.getZ(i);
    if (y > -2.05) {
      // inner rows and the tip: push inward 0–0.35 (hashed so seam duplicates match)
      const len = Math.hypot(x, z);
      if (len > 0.01) {
        const k = Math.max(0, len - hash3(Math.round(x * 100), Math.round(y * 100), Math.round(z * 100) + seed) * 0.35) / len;
        pos.setX(i, x * k);
        pos.setZ(i, z * k);
      }
    }
  }
  coneGeo.computeVertexNormals();
  const cone = new THREE.Mesh(
    coneGeo,
    new THREE.MeshStandardMaterial({ color: '#0D0F14', roughness: 0.82, metalness: 0.08, flatShading: true }),
  );
  cone.rotation.x = Math.PI;
  cone.rotation.y = rotation;
  cone.position.y = -0.45 - 2.1;
  spin.add(cone);

  // accent rim on the top heptagon
  const rimPts: number[] = [];
  for (let i = 0; i < 7; i++) {
    const a0 = (i / 7) * Math.PI * 2;
    const a1 = ((i + 1) / 7) * Math.PI * 2;
    rimPts.push(Math.sin(a0) * 4.0, TOP_Y + 0.005, Math.cos(a0) * 4.0, Math.sin(a1) * 4.0, TOP_Y + 0.005, Math.cos(a1) * 4.0);
  }
  const rimGeo = new THREE.BufferGeometry();
  rimGeo.setAttribute('position', new THREE.Float32BufferAttribute(rimPts, 3));
  const rimMaterial = new THREE.LineBasicMaterial({ color: accent, transparent: true, opacity: 0.55 });
  const rim = new THREE.LineSegments(rimGeo, rimMaterial);
  rim.rotation.y = rotation;
  spin.add(rim);

  // embers drifting from the rock tip, 6 s loop, all in the shader
  const n = 24;
  const ePos = new Float32Array(n * 3);
  const eOff = new Float32Array(n);
  for (let i = 0; i < n; i++) {
    ePos.set([(rand() - 0.5) * 0.9, 0, (rand() - 0.5) * 0.9], i * 3);
    eOff[i] = rand();
  }
  const eGeo = new THREE.BufferGeometry();
  eGeo.setAttribute('position', new THREE.BufferAttribute(ePos, 3));
  eGeo.setAttribute('aOff', new THREE.BufferAttribute(eOff, 1));
  const emberUniforms = { uTime: { value: 0 }, uColor: { value: col(accent) }, uDim: { value: 1 } };
  const embers = new THREE.Points(
    eGeo,
    new THREE.ShaderMaterial({
      ...additive,
      uniforms: emberUniforms,
      vertexShader: /* glsl */ `
        attribute float aOff;
        uniform float uTime;
        varying float vA;
        void main() {
          float k = fract(uTime / 6.0 + aOff);
          vec3 p = position + vec3(0.0, -k * 1.6, 0.0);
          vA = sin(3.14159 * k);
          gl_Position = projectionMatrix * modelViewMatrix * vec4(p, 1.0);
          gl_PointSize = 2.0;
        }`,
      fragmentShader: /* glsl */ `
        uniform vec3 uColor;
        uniform float uDim;
        varying float vA;
        void main() {
          gl_FragColor = vec4(uColor, 0.5 * vA * uDim);
          #include <colorspace_fragment>
        }`,
    }),
  );
  embers.position.y = -0.45 - 4.2;
  embers.frustumCulled = false;
  spin.add(embers);

  // halo: camera-facing radial glow, positioned behind the island every frame
  const haloUniforms = { uColor: { value: col(accent) }, uAlpha: { value: HALO_MAX } };
  const halo = new THREE.Mesh(
    new THREE.PlaneGeometry(16, 16),
    new THREE.ShaderMaterial({
      ...additive,
      uniforms: haloUniforms,
      vertexShader: /* glsl */ `
        varying vec2 vUv;
        void main() { vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }`,
      fragmentShader: /* glsl */ `
        uniform vec3 uColor;
        uniform float uAlpha;
        varying vec2 vUv;
        void main() {
          float d = length(vUv - 0.5);
          float k = 1.0 - smoothstep(0.0, 0.5, d);
          gl_FragColor = vec4(uColor, uAlpha * k * k);
          #include <colorspace_fragment>
        }`,
    }),
  );
  halo.renderOrder = -1;
  root.add(halo);

  return { root, spin, halo, haloUniforms, emberUniforms, rimMaterial };
}

export interface Beacon {
  group: THREE.Group;
  ring: THREE.Mesh;
  ringMaterial: THREE.MeshBasicMaterial;
  /** Local (spin-space) position of the drop tip, for labels and routes. */
  top: THREE.Vector3;
}

/** Shared coordinate beacon: pole + inverted drop + ground pulse ring. */
export function createBeacon(accent: string, x: number, z: number, baseY = TOP_Y): Beacon {
  const group = new THREE.Group();
  group.position.set(x, baseY, z);
  const pole = new THREE.Mesh(
    new THREE.CylinderGeometry(0.015, 0.015, 2.2, 6),
    new THREE.MeshBasicMaterial({ color: '#F5F5F7', transparent: true, opacity: 0.8 }),
  );
  pole.position.y = 1.1;
  const dropMat = new THREE.MeshStandardMaterial({
    color: '#0D0F14',
    emissive: accent,
    emissiveIntensity: 1.2,
    roughness: 0.4,
  });
  const ball = new THREE.Mesh(new THREE.SphereGeometry(0.14, 16, 12), dropMat);
  ball.position.y = 2.2 + 0.3;
  const tip = new THREE.Mesh(new THREE.ConeGeometry(0.14, 0.3, 16), dropMat);
  tip.rotation.x = Math.PI;
  tip.position.y = 2.2 + 0.15;
  const ringMaterial = new THREE.MeshBasicMaterial({ color: accent, side: THREE.DoubleSide, ...additive, opacity: 0 });
  const ring = new THREE.Mesh(new THREE.RingGeometry(0.2, 0.24, 48), ringMaterial);
  ring.rotation.x = -Math.PI / 2;
  ring.position.y = 0.02;
  group.add(pole, ball, tip, ring);
  return { group, ring, ringMaterial, top: new THREE.Vector3(x, baseY + 2.55, z) };
}

/** Pulse ring: 2.4 s every 4 s (spec §1.3.4). `boost` restarts it now. */
export function animateRing(b: Beacon, t: number, active: boolean, boostAge: number) {
  let cyc = (t % 4) / 2.4;
  if (boostAge >= 0 && boostAge < 2.4) cyc = boostAge / 2.4;
  if (!active || cyc > 1) {
    b.ringMaterial.opacity = 0;
    return;
  }
  const e = 1 - Math.pow(1 - cyc, 3);
  b.ring.scale.setScalar(1 + 3 * e);
  b.ringMaterial.opacity = 0.6 * (1 - e);
}

/** Invisible raycast proxy (spec §1.2). */
export function createProxy(radius = 1.2): THREE.Mesh {
  const m = new THREE.Mesh(new THREE.SphereGeometry(radius, 8, 6), new THREE.MeshBasicMaterial());
  m.visible = false;
  return m;
}
