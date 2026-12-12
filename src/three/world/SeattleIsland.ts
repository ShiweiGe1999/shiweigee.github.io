import * as THREE from 'three';
import { formatCoord, islands } from '../../data/islands';
import type { StationId } from '../../data/resume';
import { Island, type PickKind } from './Island';
import { TOP_Y } from './islandBase';
import { additive, col, TAU, SEED, type FrameCtx } from './util';

const ORBIT_Y = TOP_Y + 0.9;
const SAT_R = 5.2;
const SAT_H = 2.0;
const SAT_PERIOD = 40;

interface Orbit {
  packets: THREE.InstancedMesh;
  radius: number;
  speed: number;
  yaw: number;
  prev: number[];
}

/** Spec §1.4: a field of compute that reacts to events, plus the 2022 internship satellite. */
export class SeattleIsland extends Island {
  private readonly cubeUniforms = {
    uTime: { value: 0 },
    uR1: { value: new THREE.Vector3(0, 0, -100) },
    uR2: { value: new THREE.Vector3(0, 0, -100) },
    uDim: { value: 1 },
    uAmber: { value: col('#FFB454') },
  };
  private readonly orbits: Orbit[] = [];
  private readonly orbitMats: THREE.MeshBasicMaterial[] = [];
  private readonly pivot = new THREE.Group();
  readonly satellite = new THREE.Group();
  private readonly satMat: THREE.MeshStandardMaterial;
  private satBoostAt = -100;
  private lastHover = -100;
  private readonly m = new THREE.Matrix4();
  private readonly local = new THREE.Vector3();

  constructor() {
    const cfg = islands.I2;
    super(cfg, SEED + 2, 1.3, [2.9, -1.6]);

    // 1. 69 compute cubes, all motion in the vertex shader
    const grid: number[] = [];
    for (let a = -4; a <= 4; a++) for (let b = -4; b <= 4; b++) if (Math.hypot(a, b) * 0.5 <= 2.3) grid.push(a * 0.5, b * 0.5);
    const count = grid.length / 2; // 69
    const geo = new THREE.BoxGeometry(0.36, 0.36, 0.36);
    geo.setAttribute('aGrid', new THREE.InstancedBufferAttribute(new Float32Array(grid), 2));
    const mat = new THREE.MeshStandardMaterial({ color: '#2A1E10', roughness: 0.4, metalness: 0.35 });
    const u = this.cubeUniforms;
    mat.onBeforeCompile = (shader) => {
      Object.assign(shader.uniforms, u);
      shader.vertexShader = shader.vertexShader
        .replace(
          '#include <common>',
          `#include <common>
          attribute vec2 aGrid;
          uniform float uTime; uniform vec3 uR1; uniform vec3 uR2;
          varying float vHeat; varying float vUp;
          float rippleAt(vec3 r) {
            float age = max(uTime - r.z, 0.0);
            return exp(-pow(length(aGrid - r.xy) - age * 3.0, 2.0) / 0.15) * exp(-age * 1.2);
          }`,
        )
        .replace(
          '#include <begin_vertex>',
          `#include <begin_vertex>
          float dG = length(aGrid);
          float breathe = 0.25 + 0.35 * (0.5 + 0.5 * sin(uTime * 1.2 - dG * 1.4));
          float lift = breathe + 0.6 * rippleAt(uR1) + 0.21 * rippleAt(uR2);
          transformed.y += lift;
          vHeat = clamp(lift / 1.2, 0.0, 1.0);
          vUp = normal.y;`,
        );
      shader.fragmentShader = shader.fragmentShader
        .replace('#include <common>', '#include <common>\nuniform float uDim; uniform vec3 uAmber;\nvarying float vHeat; varying float vUp;')
        .replace(
          '#include <emissivemap_fragment>',
          `#include <emissivemap_fragment>
          totalEmissiveRadiance += uAmber * (0.15 + 0.9 * vHeat) * step(0.9, vUp) * uDim;`,
        );
    };
    const cubes = new THREE.InstancedMesh(geo, mat, count);
    for (let i = 0; i < count; i++) {
      this.m.makeTranslation(grid[i * 2], TOP_Y + 0.18, grid[i * 2 + 1]);
      cubes.setMatrixAt(i, this.m);
    }
    cubes.frustumCulled = false; // vertex lift moves cubes outside the CPU bounds
    this.spin.add(cubes);

    // hover / tap plane over the field
    const field = new THREE.Mesh(new THREE.CircleGeometry(2.6, 32).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial());
    field.visible = false;
    field.position.y = TOP_Y + 0.6;
    field.userData = { island: this, kind: 'cubes' as PickKind };
    this.spin.add(field);
    this.proxies.push(field);

    // 2. event orbits with packets
    const rings: [number, number, string, number, number, number][] = [
      // radius, tilt°, colour, opacity, speed rad/s, yaw
      [3.3, 12, '#FFB454', 0.5, 0.35, 0],
      [3.9, -8, '#FFD9A0', 0.3, 0.22, 2.0],
    ];
    for (const [r, tilt, color, opacity, speed, yaw] of rings) {
      const g = new THREE.Group();
      g.rotation.set((tilt * Math.PI) / 180, yaw, 0, 'YXZ');
      g.position.y = ORBIT_Y;
      const ringMat = new THREE.MeshBasicMaterial({ color, ...additive, opacity });
      this.orbitMats.push(ringMat);
      const torus = new THREE.Mesh(new THREE.TorusGeometry(r, 0.012, 6, 180), ringMat);
      torus.rotation.x = Math.PI / 2;
      const packets = new THREE.InstancedMesh(
        new THREE.SphereGeometry(0.06, 10, 8),
        new THREE.MeshBasicMaterial({ color: '#FFD9A0' }),
        3,
      );
      packets.frustumCulled = false;
      g.add(torus, packets);
      this.spin.add(g);
      this.orbits.push({ packets, radius: r, speed, yaw, prev: [0, 0, 0] });
    }

    // 3. SageMaker internship satellite on a 40 s orbit
    this.satMat = new THREE.MeshStandardMaterial({
      color: '#3A2A14',
      emissive: '#FFD9A0',
      emissiveIntensity: 0.35,
      flatShading: true,
      roughness: 0.5,
    });
    const icoGeo = new THREE.IcosahedronGeometry(0.38, 1);
    const ico = new THREE.Mesh(icoGeo, this.satMat);
    const edges = new THREE.LineSegments(
      new THREE.EdgesGeometry(icoGeo),
      new THREE.LineBasicMaterial({ color: '#FFD9A0', transparent: true, opacity: 0.6 }),
    );
    const satProxy = new THREE.Mesh(new THREE.SphereGeometry(1.2, 8, 6), new THREE.MeshBasicMaterial());
    satProxy.visible = false;
    satProxy.userData = { island: this, kind: 'satellite' as PickKind, radius: 1.2 };
    this.satellite.add(ico, edges, satProxy);
    this.satellite.position.set(SAT_R, SAT_H, 0);
    this.proxies.push(satProxy);

    const tetherGeo = new THREE.BufferGeometry().setFromPoints([new THREE.Vector3(0, TOP_Y + 0.6, 0), new THREE.Vector3(SAT_R, SAT_H, 0)]);
    const tether = new THREE.Line(
      tetherGeo,
      new THREE.LineDashedMaterial({ color: '#FFD9A0', dashSize: 0.12, gapSize: 0.1, transparent: true, opacity: 0.35 }),
    );
    tether.computeLineDistances();
    this.pivot.add(this.satellite, tether);
    this.root.add(this.pivot);

    this.labels.push(
      {
        anchor: this.beacon.group,
        offset: new THREE.Vector3(0, 2.85, 0),
        lines: [formatCoord(cfg.lat, cfg.lon), cfg.city],
        only: ['I2'],
      },
      {
        anchor: this.satellite,
        offset: new THREE.Vector3(0, 0.75, 0),
        lines: ['2022 · SAGEMAKER DATA WRANGLER · INTERN'],
        only: ['I2sat'],
      },
    );
  }

  private ripple(slot: 'uR1' | 'uR2', x: number, z: number) {
    if (this.reduced) return;
    this.cubeUniforms[slot].value.set(x, z, this.time);
  }

  /** Satellite azimuth around the island (Spherical theta convention). */
  satelliteAzimuth(): number {
    return this.pivot.rotation.y + Math.PI / 2;
  }

  onArrive() {
    this.ripple('uR1', 0, 0);
  }

  hover(kind: PickKind, point: THREE.Vector3) {
    if (kind !== 'cubes' || this.wall - this.lastHover < 0.6) return;
    this.lastHover = this.wall;
    this.spin.worldToLocal(this.local.copy(point));
    this.ripple('uR1', this.local.x, this.local.z);
  }

  click(kind: PickKind, point: THREE.Vector3): StationId {
    if (kind === 'satellite') {
      if (!this.reduced) this.satBoostAt = this.time;
      return 'I2sat';
    }
    if (kind === 'cubes') {
      this.spin.worldToLocal(this.local.copy(point));
      this.ripple('uR1', this.local.x, this.local.z);
    } else this.pulseBeacon();
    return 'I2';
  }

  tick(ctx: FrameCtx) {
    const t = this.time;
    this.cubeUniforms.uTime.value = t;
    this.cubeUniforms.uDim.value = this.dim;
    this.orbitMats[0].opacity = 0.5 * (0.4 + 0.6 * this.dim);
    this.orbitMats[1].opacity = 0.3 * (0.4 + 0.6 * this.dim);

    for (const o of this.orbits) {
      for (let i = 0; i < 3; i++) {
        const a = (((t * o.speed + (i * TAU) / 3) % TAU) + TAU) % TAU;
        this.m.makeTranslation(Math.cos(a) * o.radius, 0, Math.sin(a) * o.radius);
        o.packets.setMatrixAt(i, this.m);
        // a packet passing 0° fires a small invoke ripple into the field
        if (this.active && !ctx.reduced && a < o.prev[i]) this.ripple('uR2', 2.1 * Math.cos(o.yaw), -2.1 * Math.sin(o.yaw));
        o.prev[i] = a;
      }
      o.packets.instanceMatrix.needsUpdate = true;
    }

    this.pivot.rotation.y = (t * TAU) / SAT_PERIOD;
    const age = t - this.satBoostAt;
    this.satellite.scale.setScalar(1 + 0.15 * Math.max(0, 1 - Math.abs(age - 0.3) / 0.9) * (age >= 0 ? 1 : 0));
    this.satellite.rotation.y = t * 0.4;
    this.satMat.emissiveIntensity = 0.35 * (0.5 + 0.5 * this.dim);
  }
}
