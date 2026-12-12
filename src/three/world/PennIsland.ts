import * as THREE from 'three';
import { formatCoord, islands } from '../../data/islands';
import type { StationId } from '../../data/resume';
import { Island, type PickKind } from './Island';
import { TOP_Y } from './islandBase';
import { additive, col, mulberry32, SEED } from './util';

/** I3 height function, shared by the terrain and the particle layer (spec §1.5). */
const WAVE_GLSL = /* glsl */ `
uniform float uTime;
uniform float uAmp;
float waveH(vec2 p) {
  float h = 0.35 * sin(1.6 * p.x + uTime * 0.6) * cos(1.3 * p.y - uTime * 0.4)
          + 0.22 * sin(2.7 * length(p) - uTime * 1.1)
          + 0.12 * sin(3.1 * p.x + 2.3 * p.y + uTime * 0.8);
  h *= smoothstep(3.3, 2.4, length(p));
  // lift the interior so the lowest trough stays above the mesa top
  return (h + 0.7 * smoothstep(3.3, 2.4, length(p))) * uAmp;
}`;

const FIELD_Y = 0.5;

/** Spec §1.5: terrain being shaped by an equation. */
export class PennIsland extends Island {
  private readonly wave = { uTime: { value: 0 }, uAmp: { value: 1 } };
  private readonly terrainUniforms: Record<string, { value: unknown }>;
  private readonly pointUniforms: Record<string, { value: unknown }>;
  private readonly particles: THREE.Points;
  private readonly ringMats: THREE.LineBasicMaterial[] = [];
  private ampAt = -100;

  constructor(lite: boolean, dpr: { value: number }) {
    const cfg = islands.I3;
    super(cfg, SEED + 3, 3.7, [2.4, 2.4]);
    const seg = lite ? 96 : 160;

    const geo = new THREE.PlaneGeometry(6.6, 6.6, seg, seg);
    geo.rotateX(-Math.PI / 2);
    this.terrainUniforms = {
      ...this.wave,
      uLow: { value: col('#1B1E3A') },
      uHigh: { value: col('#3B3F7A') },
      uViolet: { value: col(cfg.accent2) },
      uStar: { value: col('#E0E7FF') },
      uDim: { value: 1 },
    };
    const terrain = new THREE.Mesh(
      geo,
      new THREE.ShaderMaterial({
        uniforms: this.terrainUniforms,
        side: THREE.DoubleSide,
        vertexShader: /* glsl */ `
          ${WAVE_GLSL}
          varying float vH; varying vec2 vP; varying vec3 vWorld;
          void main() {
            vec2 p = position.xz;
            float h = waveH(p);
            vH = h; vP = p;
            vec4 w = modelMatrix * vec4(position.x, h, position.z, 1.0);
            vWorld = w.xyz;
            gl_Position = projectionMatrix * viewMatrix * w;
          }`,
        fragmentShader: /* glsl */ `
          uniform vec3 uLow; uniform vec3 uHigh; uniform vec3 uViolet; uniform vec3 uStar; uniform float uDim;
          varying float vH; varying vec2 vP; varying vec3 vWorld;
          void main() {
            if (length(vP) > 3.3) discard;
            vec3 n = normalize(cross(dFdx(vWorld), dFdy(vWorld)));
            float lambert = 0.6 + 0.4 * abs(dot(n, normalize(vec3(0.4, 1.0, 0.5))));
            vec3 c = mix(uLow, uHigh, clamp(vH / 1.4, 0.0, 1.0)) * lambert;
            float hh = vH * 8.0;
            float dc = 0.5 - abs(fract(hh) - 0.5);
            float fw = fwidth(hh);
            float line = 1.0 - smoothstep(fw * 0.4, fw * 1.6, dc);
            c = mix(c, uViolet, line * 0.75 * (0.4 + 0.6 * uDim));
            c += uStar * smoothstep(1.1, 1.35, vH) * 0.35 * uDim;
            gl_FragColor = vec4(c, 1.0);
            #include <colorspace_fragment>
          }`,
      }),
    );
    terrain.position.y = FIELD_Y;
    terrain.frustumCulled = false;
    this.spin.add(terrain);

    // particle layer: every 2nd vertex, shuffled so a draw range is an even subset
    const rand = mulberry32(SEED + 33);
    const pts: number[] = [];
    const step = 6.6 / seg;
    for (let i = 0; i <= seg; i += 2) for (let j = 0; j <= seg; j += 2) pts.push(-3.3 + i * step, -3.3 + j * step);
    const n = pts.length / 2;
    const order = Array.from({ length: n }, (_, i) => i);
    for (let i = n - 1; i > 0; i--) {
      const j = Math.floor(rand() * (i + 1));
      [order[i], order[j]] = [order[j], order[i]];
    }
    const pos = new Float32Array(n * 3);
    const ids = new Float32Array(n);
    order.forEach((src, k) => {
      pos.set([pts[src * 2], 0, pts[src * 2 + 1]], k * 3);
      ids[k] = k;
    });
    const pGeo = new THREE.BufferGeometry();
    pGeo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
    pGeo.setAttribute('aId', new THREE.BufferAttribute(ids, 1));
    this.pointUniforms = { ...this.wave, uDpr: dpr, uStar: { value: col('#E0E7FF') }, uDim: { value: 1 } };
    this.particles = new THREE.Points(
      pGeo,
      new THREE.ShaderMaterial({
        ...additive,
        uniforms: this.pointUniforms,
        vertexShader: /* glsl */ `
          ${WAVE_GLSL}
          attribute float aId;
          uniform float uDpr;
          varying float vA;
          float hash(float x) { return fract(sin(x * 12.9898) * 43758.5453); }
          void main() {
            vec2 p = position.xz;
            vA = length(p) > 3.3 ? 0.0 : 0.25 + 0.5 * hash(aId + floor(uTime * 0.5));
            gl_Position = projectionMatrix * modelViewMatrix * vec4(p.x, waveH(p) + 0.04, p.y, 1.0);
            gl_PointSize = 1.4 * uDpr;
          }`,
        fragmentShader: /* glsl */ `
          uniform vec3 uStar; uniform float uDim;
          varying float vA;
          void main() {
            gl_FragColor = vec4(uStar, vA * uDim);
            #include <colorspace_fragment>
          }`,
      }),
    );
    this.particles.position.y = FIELD_Y;
    this.particles.frustumCulled = false;
    if (lite) this.particles.geometry.setDrawRange(0, Math.min(n, 2300));
    this.spin.add(this.particles);

    // teaching orbits (CIS 350 / CIS 557), static
    for (const r of [3.7, 4.1]) {
      const ring: THREE.Vector3[] = [];
      for (let i = 0; i < 128; i++) ring.push(new THREE.Vector3(Math.cos((i / 128) * Math.PI * 2) * r, 0, Math.sin((i / 128) * Math.PI * 2) * r));
      const rm = new THREE.LineBasicMaterial({ color: cfg.accent, transparent: true, opacity: 0.25 });
      this.ringMats.push(rm);
      const loop = new THREE.LineLoop(new THREE.BufferGeometry().setFromPoints(ring), rm);
      loop.position.y = TOP_Y + 0.15 + (r - 3.7) * 0.5;
      this.spin.add(loop);
    }

    const field = new THREE.Mesh(new THREE.CircleGeometry(3.3, 32).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial());
    field.visible = false;
    field.position.y = FIELD_Y + 0.2;
    field.userData = { island: this, kind: 'terrain' as PickKind };
    this.spin.add(field);
    this.proxies.push(field);

    this.labels.push({
      anchor: this.beacon.group,
      offset: new THREE.Vector3(0, 2.85, 0),
      lines: [formatCoord(cfg.lat, cfg.lon), cfg.city],
    });
  }

  click(kind: PickKind): StationId {
    if (!this.reduced) this.ampAt = this.time;
    if (kind === 'beacon') this.pulseBeacon();
    return 'I3';
  }

  degrade() {
    this.particles.geometry.setDrawRange(0, 2300);
  }

  tick() {
    this.wave.uTime.value = this.time;
    const age = this.time - this.ampAt;
    this.wave.uAmp.value = 1 + (age >= 0 && age < 1.5 ? 0.6 * (1 - age / 1.5) : 0);
    this.terrainUniforms.uDim.value = this.dim;
    this.pointUniforms.uDim.value = this.dim;
    for (const m of this.ringMats) m.opacity = 0.25 * (0.4 + 0.6 * this.dim);
  }
}
