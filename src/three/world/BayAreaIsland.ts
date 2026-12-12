import * as THREE from 'three';
import { formatCoord, islands } from '../../data/islands';
import type { StationId } from '../../data/resume';
import { Island, type PickKind } from './Island';
import { additive, col, mulberry32, SEED, type FrameCtx } from './util';

const CELL = 0.42;
const MAJOR = CELL * 3;
const STREET_Y = 0.46;

/** Spec §1.3: a city map you could hold in your hand. */
export class BayAreaIsland extends Island {
  private readonly buildings: THREE.InstancedMesh;
  private readonly winUniforms = { uDim: { value: 1 } };
  private readonly gridUniforms: Record<string, { value: unknown }>;
  private readonly trailUniforms: { uPhase: { value: number }; uDim: { value: number } }[] = [];
  private phase = 0;
  private fastUntil = -1;
  private readonly fullCount: number;

  constructor(lite: boolean) {
    const cfg = islands.I1;
    super(cfg, SEED + 1, 2.0, [CELL * 1.5, CELL * 1.5]);
    const rand = mulberry32(SEED + 11);

    // 1. street grid disc
    const gridGeo = new THREE.CircleGeometry(3.5, 64);
    gridGeo.rotateX(-Math.PI / 2);
    this.gridUniforms = {
      uBase: { value: col('#0B0E14') },
      uIce: { value: col(cfg.accent) },
      uTeal: { value: col(cfg.accent2) },
      uDim: { value: 1 },
    };
    const grid = new THREE.Mesh(
      gridGeo,
      new THREE.ShaderMaterial({
        uniforms: this.gridUniforms,
        vertexShader: /* glsl */ `
          varying vec2 vP;
          void main() { vP = position.xz; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }`,
        fragmentShader: /* glsl */ `
          uniform vec3 uBase; uniform vec3 uIce; uniform vec3 uTeal; uniform float uDim;
          varying vec2 vP;
          float gridLine(vec2 p, float s, float w) {
            vec2 g = p / s;
            vec2 d = abs(fract(g - 0.5) - 0.5) / fwidth(g);
            return 1.0 - min(min(d.x, d.y) / w, 1.0);
          }
          void main() {
            float edge = smoothstep(3.5, 3.1, length(vP));
            float minor = gridLine(vP, ${CELL.toFixed(2)}, 1.0);
            float major = gridLine(vP, ${MAJOR.toFixed(2)}, 1.6);
            vec3 c = uBase + uIce * minor * 0.18 * uDim * edge + uTeal * major * 0.55 * uDim * edge;
            gl_FragColor = vec4(c, 1.0);
            #include <colorspace_fragment>
          }`,
      }),
    );
    grid.position.y = STREET_Y;
    this.spin.add(grid);

    // 2. buildings on cell centres, CBD taller
    const cells: [number, number, number][] = [];
    for (let i = -9; i < 9; i++) {
      for (let j = -9; j < 9; j++) {
        const x = (i + 0.5) * CELL;
        const z = (j + 0.5) * CELL;
        const d = Math.hypot(x, z);
        if (d > 3.2) continue;
        const pi = ((i % 3) + 3) % 3;
        const pj = ((j % 3) + 3) % 3;
        if (pi === 1 && pj === 1) continue; // small plazas keep the grid breathing (beacon stands in one)
        cells.push([x, z, d]);
      }
    }
    for (let i = cells.length - 1; i > 0; i--) {
      const j = Math.floor(rand() * (i + 1));
      [cells[i], cells[j]] = [cells[j], cells[i]];
    }
    const total = Math.min(140, cells.length);
    this.fullCount = lite ? Math.min(80, total) : total;
    const mat = new THREE.MeshStandardMaterial({ color: '#161B26', roughness: 0.55, metalness: 0.2 });
    const winUniforms = this.winUniforms;
    mat.onBeforeCompile = (shader) => {
      shader.uniforms.uDim = winUniforms.uDim;
      shader.vertexShader = shader.vertexShader
        .replace(
          '#include <common>',
          '#include <common>\nattribute float aLit;\nattribute float aFloors;\nvarying vec3 vLocal;\nvarying float vLit;\nvarying float vFloors;',
        )
        .replace('#include <begin_vertex>', '#include <begin_vertex>\nvLocal = position; vLit = aLit; vFloors = aFloors;');
      shader.fragmentShader = shader.fragmentShader
        .replace('#include <common>', '#include <common>\nuniform float uDim;\nvarying vec3 vLocal;\nvarying float vLit;\nvarying float vFloors;')
        .replace(
          '#include <emissivemap_fragment>',
          `#include <emissivemap_fragment>
          float rows = step(0.55, fract((vLocal.y + 0.5) * vFloors));
          float cols = step(0.45, fract((vLocal.x + vLocal.z + 1.0) * 4.0));
          float side = 1.0 - step(0.495, abs(vLocal.y));
          totalEmissiveRadiance += vec3(0.81, 0.94, 1.0) * rows * cols * vLit * side * 0.55 * uDim;`,
        );
    };
    const boxGeo = new THREE.BoxGeometry(1, 1, 1);
    const lit = new Float32Array(total);
    const floors = new Float32Array(total);
    this.buildings = new THREE.InstancedMesh(boxGeo, mat, total);
    const m = new THREE.Matrix4();
    const heights: { h: number; x: number; z: number }[] = [];
    for (let n = 0; n < total; n++) {
      const [x, z, d] = cells[n];
      const r = rand();
      const h = 0.12 + 1.5 * r * r * r + 0.9 * Math.pow(1 - d / 3.2, 2);
      const w = 0.26 + rand() * 0.08;
      const w2 = 0.26 + rand() * 0.08;
      m.makeScale(w, h, w2).setPosition(x, STREET_Y + h / 2, z);
      this.buildings.setMatrixAt(n, m);
      lit[n] = rand() < 0.35 ? 1 : 0;
      floors[n] = h * 14;
      if (n < this.fullCount) heights.push({ h, x, z });
    }
    boxGeo.setAttribute('aLit', new THREE.InstancedBufferAttribute(lit, 1));
    boxGeo.setAttribute('aFloors', new THREE.InstancedBufferAttribute(floors, 1));
    this.buildings.count = this.fullCount;
    this.buildings.userData = { island: this, kind: 'city' as PickKind };
    this.spin.add(this.buildings);
    this.proxies.push(this.buildings);

    // roof lights on the six tallest
    heights.sort((a, b) => b.h - a.h);
    const roofs = new THREE.InstancedMesh(
      new THREE.BoxGeometry(1, 1, 1),
      new THREE.MeshBasicMaterial({ color: new THREE.Color(cfg.accent).multiplyScalar(0.6) }),
      6,
    );
    heights.slice(0, 6).forEach((b, i) => {
      m.makeScale(0.1, 0.03, 0.1).setPosition(b.x, STREET_Y + b.h + 0.015, b.z);
      roofs.setMatrixAt(i, m);
    });
    this.spin.add(roofs);

    // 3. flowing navigation trails along main-street intersections
    const nodes: [number, number][] = [];
    for (let a = -2; a <= 2; a++) for (let b = -2; b <= 2; b++) if (Math.hypot(a * MAJOR, b * MAJOR) < 2.9) nodes.push([a, b]);
    const key = (a: number, b: number) => `${a},${b}`;
    const ok = new Set(nodes.map(([a, b]) => key(a, b)));
    for (let t = 0; t < 3; t++) {
      const start = nodes[Math.floor(rand() * nodes.length)];
      const path: [number, number][] = [start];
      const seen = new Set([key(...start)]);
      for (let s = 0; s < 6; s++) {
        const [a, b] = path[path.length - 1];
        const options = (
          [
            [a + 1, b],
            [a - 1, b],
            [a, b + 1],
            [a, b - 1],
          ] as [number, number][]
        ).filter(([x, y]) => ok.has(key(x, y)) && !seen.has(key(x, y)));
        if (!options.length) break;
        const next = options[Math.floor(rand() * options.length)];
        path.push(next);
        seen.add(key(...next));
      }
      if (path.length < 2) continue;
      const curve = new THREE.CatmullRomCurve3(
        path.map(([a, b]) => new THREE.Vector3(a * MAJOR, STREET_Y + 0.04, b * MAJOR)),
        false,
        'catmullrom',
        0.05,
      );
      const u = {
        uPhase: { value: 0 },
        uOff: { value: rand() },
        uDim: { value: 1 },
        uTeal: { value: col(cfg.accent2) },
      };
      this.trailUniforms.push(u);
      const tube = new THREE.Mesh(
        new THREE.TubeGeometry(curve, 160, 0.03, 6, false),
        new THREE.ShaderMaterial({
          ...additive,
          uniforms: u,
          vertexShader: /* glsl */ `
            varying vec2 vUv;
            void main() { vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }`,
          fragmentShader: /* glsl */ `
            uniform float uPhase; uniform float uOff; uniform float uDim; uniform vec3 uTeal;
            varying vec2 vUv;
            void main() {
              float f = fract(vUv.x * 2.0 - uPhase + uOff);
              float a = smoothstep(0.0, 0.08, f) * (1.0 - smoothstep(0.08, 0.32, f));
              float head = smoothstep(0.03, 0.08, f) * (1.0 - smoothstep(0.08, 0.13, f));
              vec3 c = mix(uTeal, vec3(0.91), head);
              gl_FragColor = vec4(c, (a + 0.1) * uDim);
              #include <colorspace_fragment>
            }`,
        }),
      );
      this.spin.add(tube);
    }

    this.labels.push({
      anchor: this.beacon.group,
      offset: new THREE.Vector3(0, 2.85, 0),
      lines: [formatCoord(cfg.lat, cfg.lon), cfg.city],
    });
  }

  click(_kind: PickKind): StationId {
    this.pulseBeacon();
    this.fastUntil = this.time + 1.2;
    return 'I1';
  }

  degrade() {
    this.buildings.count = Math.min(80, this.fullCount);
  }

  tick(ctx: FrameCtx) {
    if (ctx.reduced) this.phase = this.time * 0.35;
    else if (this.active) this.phase += ctx.dt * 0.35 * (this.time < this.fastUntil ? 2 : 1);
    this.winUniforms.uDim.value = this.dim;
    this.gridUniforms.uDim.value = this.dim;
    for (const u of this.trailUniforms) {
      u.uPhase.value = this.phase;
      u.uDim.value = this.dim;
    }
  }
}

