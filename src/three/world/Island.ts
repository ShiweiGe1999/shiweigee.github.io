import * as THREE from 'three';
import type { StationId } from '../../data/resume';
import { HALO_MAX, TOP_Y, animateRing, createBeacon, createIslandBase, type Beacon, type IslandBase } from './islandBase';
import type { IslandConfig } from '../../data/islands';
import type { FrameCtx } from './util';

export interface LabelSpec {
  anchor: THREE.Object3D;
  offset: THREE.Vector3;
  lines: string[];
  /** Stations where the label shows (default: any station of this island). */
  only?: StationId[];
}

export type PickKind = 'beacon' | 'city' | 'cubes' | 'satellite' | 'terrain';

/** Shared behaviour of the three islands: float, spin, dimming, halo, beacon pulse. */
export abstract class Island {
  readonly config: IslandConfig;
  readonly base: IslandBase;
  readonly root: THREE.Group;
  readonly spin: THREE.Group;
  readonly beacon: Beacon;
  readonly basePosition: THREE.Vector3;
  readonly proxies: THREE.Object3D[] = [];
  readonly labels: LabelSpec[] = [];
  light: THREE.PointLight | null = null;
  /** Island-local animation clock; frozen while the island is not current. */
  time: number;
  active = false;
  dim = 0.35;
  protected boostAt = -100;
  /** Wall clock (s) and reduced-motion flag of the last frame. */
  protected wall = 0;
  protected reduced = false;
  private readonly stillTime: number;
  private readonly tmp = new THREE.Vector3();

  constructor(config: IslandConfig, seed: number, stillTime: number, beaconXZ: [number, number]) {
    this.config = config;
    this.stillTime = stillTime;
    this.time = stillTime;
    this.base = createIslandBase(config.accent, seed);
    this.root = this.base.root;
    this.spin = this.base.spin;
    this.basePosition = new THREE.Vector3(...config.position);
    this.root.position.copy(this.basePosition);
    this.beacon = createBeacon(config.accent, beaconXZ[0], beaconXZ[1]);
    this.spin.add(this.beacon.group);

    const proxy = new THREE.Mesh(new THREE.SphereGeometry(1.2, 8, 6), new THREE.MeshBasicMaterial());
    proxy.visible = false;
    proxy.position.set(beaconXZ[0], TOP_Y + 1.6, beaconXZ[1]);
    proxy.userData = { island: this, kind: 'beacon' as PickKind, radius: 1.2 };
    this.spin.add(proxy);
    this.proxies.push(proxy);
  }

  addLight(intensity: number) {
    this.light = new THREE.PointLight(this.config.accent, intensity, 12, 2);
    this.light.position.set(0, 3.5, 0);
    this.root.add(this.light);
  }

  frame(ctx: FrameCtx) {
    this.wall = ctx.time;
    this.reduced = ctx.reduced;
    const k = 1 - Math.exp(-ctx.dt * 4);
    this.dim += ((this.active ? 1 : 0.35) - this.dim) * k;
    if (ctx.reduced) this.time = this.stillTime;
    else if (this.active) this.time += ctx.dt;

    this.root.position.y = this.basePosition.y + (ctx.reduced ? 0 : Math.sin(ctx.time * 0.6 + this.config.phase) * 0.12);
    if (!ctx.reduced) this.spin.rotation.y += 0.0006 * ctx.dt * 60;

    // halo sits behind the island, facing the camera
    const dir = this.tmp.copy(ctx.camera.position).sub(this.root.position).normalize();
    this.base.halo.position.copy(dir).multiplyScalar(-5);
    this.base.halo.position.y += 0.5;
    this.base.halo.quaternion.copy(ctx.camera.quaternion);
    this.base.haloUniforms.uAlpha.value = HALO_MAX * this.dim;
    this.base.emberUniforms.uTime.value = this.time;
    this.base.emberUniforms.uDim.value = this.dim;
    this.base.rimMaterial.opacity = 0.55 * (0.4 + 0.6 * this.dim);
    if (this.light) this.light.intensity += ((this.active ? 6 : 1.2) - this.light.intensity) * k;

    animateRing(this.beacon, this.time, this.active, this.time - this.boostAt);
    this.tick(ctx);
  }

  /** Station that a click on this island should open. */
  abstract click(kind: PickKind, point: THREE.Vector3): StationId;
  abstract tick(ctx: FrameCtx): void;
  hover(_kind: PickKind, _point: THREE.Vector3): void {}
  onArrive(): void {}
  /** Tier A → B: cheaper instance counts. */
  degrade(): void {}

  protected pulseBeacon() {
    if (this.reduced) return;
    this.boostAt = this.time;
  }
}
