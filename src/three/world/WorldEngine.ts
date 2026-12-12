import * as THREE from 'three';
import { islandOf, islands as islandConfig, type IslandId } from '../../data/islands';
import type { StationId } from '../../data/resume';
import type { SectionId } from '../../lib/store';
import { createAtmosphere } from './Atmosphere';
import { BayAreaIsland } from './BayAreaIsland';
import { CameraDirector } from './CameraDirector';
import { createRoutes, type RouteSegment } from './EnergyRoutes';
import type { Island, PickKind } from './Island';
import { PennIsland } from './PennIsland';
import { SeattleIsland } from './SeattleIsland';
import { clamp01, DEG, type FrameCtx } from './util';

export interface WorldOptions {
  tier: 'A' | 'B';
  reduced: boolean;
  /** Play the overview → I1 opening (first load only). */
  intro: boolean;
  initial: WorldInput;
  labelLayer: HTMLElement;
  /** Island click → scroll to its card and fly there. */
  onStation: (station: StationId) => void;
  onFallback: () => void;
  /** Receives the active island's screen rect about every 250 ms. */
  onSceneRect: (r: { left: number; top: number; right: number; bottom: number }) => void;
}

export interface WorldInput {
  station: StationId;
  section: SectionId;
}

/** Station table, spec §1.8 (r, polar°, azimuth°). */
const POSES: Record<Exclude<StationId, 'overview' | 'I2sat'>, [number, number, number]> = {
  I1: [11.5, 60, 20],
  I2: [11.5, 62, -25],
  I3: [12.5, 55, 10],
};
const OVERVIEW_TARGET = new THREE.Vector3(-0.7, 0.7, -16.7);
const ORDER: IslandId[] = ['I1', 'I2', 'I3'];

interface Label {
  el: HTMLDivElement;
  island: Island;
  anchor: THREE.Object3D;
  offset: THREE.Vector3;
  only?: StationId[];
  x: number;
  y: number;
  shown: boolean;
  mode: string;
}

/** Spec §1: renderer, scene, loop, tiering, interaction and disposal for the Archipelago. */
export class WorldEngine {
  private readonly canvas: HTMLCanvasElement;
  private readonly opts: WorldOptions;
  private readonly renderer: THREE.WebGLRenderer;
  private readonly scene = new THREE.Scene();
  private readonly camera = new THREE.PerspectiveCamera(40, 1, 0.1, 420);
  private readonly director: CameraDirector;
  private readonly islands: Record<IslandId, Island>;
  private readonly list: Island[];
  private readonly seattle: SeattleIsland;
  private readonly routes: RouteSegment[];
  private readonly stars: THREE.Points;
  private readonly fog: THREE.FogExp2;
  private readonly sharedLight: THREE.PointLight | null = null;
  private readonly dpr = { value: 1 };
  private readonly raycaster = new THREE.Raycaster();
  private readonly proxies: THREE.Object3D[];
  private readonly labels: Label[] = [];

  private raf = 0;
  private running = false;
  private readonly clock = new THREE.Clock(false);
  private time = 0;
  /** Wall-clock origin for camera flights, so slow devices still land on time. */
  private t0 = -1;
  private width = 1;
  private height = 1;
  private portrait = false;
  private wide = false;
  private offX = 0;
  private offY = 0;
  private degraded = false;
  private slow = 0;
  private sample = 0;
  private rectTimer = 0;
  private dirty = 2;
  private arrived = true;
  private input: WorldInput = { station: 'I1', section: 'hero' };

  // pointer state
  private down = { x: 0, y: 0, lastX: 0, lastY: 0, id: -1, type: '', pending: false, moved: 0 };
  private lastHover = 0;
  private hoverIsland: Island | null = null;

  // scratch objects (no allocation per frame)
  private readonly ndc = new THREE.Vector2();
  private readonly v = new THREE.Vector3();
  private readonly tmpColor = new THREE.Color();
  private readonly sph = new THREE.Spherical();
  private readonly rect = { left: 0, top: 0, right: 0, bottom: 0 };
  private readonly ctx: FrameCtx;

  constructor(canvas: HTMLCanvasElement, opts: WorldOptions) {
    this.canvas = canvas;
    this.opts = opts;
    const lite = opts.tier === 'B';

    this.renderer = new THREE.WebGLRenderer({ canvas, antialias: !lite, alpha: false, powerPreference: lite ? 'low-power' : 'high-performance' });
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    this.renderer.toneMappingExposure = 1.05;
    this.renderer.outputColorSpace = THREE.SRGBColorSpace;

    const atmo = createAtmosphere(this.scene, lite ? 600 : 1500, this.dpr);
    this.stars = atmo.stars;
    this.fog = atmo.fog;

    const i1 = new BayAreaIsland(lite);
    this.seattle = new SeattleIsland();
    const i3 = new PennIsland(lite, this.dpr);
    this.islands = { I1: i1, I2: this.seattle, I3: i3 };
    this.list = [i1, this.seattle, i3];
    for (const isl of this.list) {
      this.scene.add(isl.root);
      if (!lite) isl.addLight(1.2);
    }
    if (lite) {
      // Tier B: one point light that follows the current island
      this.sharedLight = new THREE.PointLight(islandConfig.I1.accent, 6, 12, 2);
      this.scene.add(this.sharedLight);
    }
    this.routes = createRoutes(this.scene, this.list);
    this.proxies = this.list.flatMap((i) => i.proxies);
    this.buildLabels();

    this.director = new CameraDirector(this.camera, this.resolvePose);
    this.director.parallax = !lite;
    this.ctx = { dt: 0, time: 0, camera: this.camera, reduced: opts.reduced };

    this.resize();
    this.input = { ...opts.initial };
    // opening: overview → I1 in 2.2 s; reduced motion / Clean Read return cut straight to the current station
    if (opts.reduced || !opts.intro) {
      this.director.cut(this.input.station);
      this.routes.forEach((r) => (r.uniforms.uReveal.value = 1));
    } else {
      this.director.cut('overview');
      this.director.flyTo(this.input.station, 0, 2.2);
      this.arrived = false;
    }
    this.setActive(this.input.station);
    this.bind();
    this.start();
  }

  // ---------- public ----------

  update(input: WorldInput) {
    const prev = this.input;
    this.input = input;
    this.dirty = 2;
    if (prev.station !== input.station) {
      if (this.opts.reduced) this.director.cut(input.station);
      else {
        this.director.flyTo(input.station, this.now(), this.portrait || this.width < 768 ? 1.1 : 1.6);
        this.arrived = false;
      }
      this.setActive(input.station);
    }
  }

  dispose() {
    this.stop();
    window.removeEventListener('resize', this.onResize);
    document.removeEventListener('visibilitychange', this.onVisibility);
    this.canvas.removeEventListener('webglcontextlost', this.onContextLost);
    window.removeEventListener('pointermove', this.onPointerMove);
    this.canvas.removeEventListener('pointerdown', this.onPointerDown);
    this.canvas.removeEventListener('pointerup', this.onPointerUp);
    this.canvas.removeEventListener('pointercancel', this.onPointerCancel);
    this.scene.traverse((o) => {
      const m = o as THREE.Mesh;
      m.geometry?.dispose();
      const mat = m.material as THREE.Material | THREE.Material[] | undefined;
      if (Array.isArray(mat)) mat.forEach((x) => x.dispose());
      else mat?.dispose();
      if ((o as THREE.InstancedMesh).isInstancedMesh) (o as THREE.InstancedMesh).dispose();
    });
    this.scene.clear();
    this.labels.forEach((l) => l.el.remove());
    this.labels.length = 0;
    this.renderer.renderLists.dispose();
    this.renderer.dispose();
    this.renderer.forceContextLoss();
  }

  /** For QA: GPU memory counters after dispose. */
  get info() {
    return this.renderer.info;
  }

  /** For QA: current camera/flight state. */
  debugState() {
    const p = this.camera.position;
    return {
      station: this.director.station,
      progress: this.director.progress,
      time: +this.time.toFixed(2),
      degraded: this.degraded,
      cam: [+p.x.toFixed(1), +p.y.toFixed(1), +p.z.toFixed(1)],
      calls: this.renderer.info.render.calls,
      triangles: this.renderer.info.render.triangles,
    };
  }

  private now() {
    return this.t0 < 0 ? 0 : (performance.now() - this.t0) / 1000;
  }

  // ---------- poses ----------

  private resolvePose = (station: StationId, pos: THREE.Vector3, target: THREE.Vector3) => {
    let r: number;
    let polar: number;
    let az: number;
    // Spec r values assume a roomy landscape view; scale up so an island (~9 × 10 units with its rock)
    // fits the right 50% on wide screens and the upper 45% on portrait phones.
    const aspect = this.width / this.height;
    const span = 2 * Math.tan(20 * DEG);
    const fracH = this.portrait ? 0.45 : 0.8;
    const fracW = this.wide ? 0.5 : 0.84;
    const fit = Math.max(10 / fracH, 9 / (fracW * aspect)) / span;
    const k = Math.max(1, fit / 11.5);
    if (station === 'overview') {
      target.copy(OVERVIEW_TARGET);
      [r, polar, az] = [46, 58, 15];
      if (this.portrait) r *= 2.0;
      r = Math.max(r * 1.2, 40 / (span * aspect * 0.9));
    } else if (station === 'I2sat') {
      this.seattle.satellite.getWorldPosition(target);
      r = 8.5 * k;
      polar = 66;
      az = this.seattle.satelliteAzimuth() / DEG + 35;
    } else {
      target.copy(this.islands[station].basePosition);
      target.y += 0.9;
      [r, polar, az] = POSES[station];
      r *= k;
    }
    this.sph.set(r, polar * DEG, az * DEG);
    pos.setFromSpherical(this.sph).add(target);
  };

  private setActive(station: StationId) {
    const id = islandOf(station);
    for (const isl of this.list) isl.active = station === 'overview' || isl.config.id === id;
  }

  // ---------- labels ----------

  private buildLabels() {
    for (const isl of this.list) {
      for (const spec of isl.labels) {
        const el = document.createElement('div');
        el.className = 'world-label';
        el.style.setProperty('--label-accent', isl.config.accent);
        spec.lines.forEach((line, i) => {
          const span = document.createElement('span');
          span.textContent = line;
          if (i > 0) span.className = 'world-label-sub';
          el.appendChild(span);
        });
        this.opts.labelLayer.appendChild(el);
        this.labels.push({ el, island: isl, anchor: spec.anchor, offset: spec.offset, only: spec.only, x: -1, y: -1, shown: false, mode: '' });
      }
    }
  }

  private updateLabels() {
    const background = this.input.section === 'work' || this.input.section === 'stack';
    for (const l of this.labels) {
      const flyingAway = this.director.progress >= 0 && this.director.progress < 0.85;
      let show =
        !background &&
        l.island.active &&
        this.input.station !== 'overview' &&
        !flyingAway &&
        (!l.only || l.only.includes(this.input.station));
      if (show) {
        this.v.copy(l.offset);
        l.anchor.localToWorld(this.v);
        this.v.project(this.camera);
        if (this.v.z > 1 || Math.abs(this.v.x) > 1.05 || Math.abs(this.v.y) > 1.05) show = false;
        else {
          const x = Math.round((this.v.x * 0.5 + 0.5) * this.width);
          const y = Math.round((-this.v.y * 0.5 + 0.5) * this.height);
          if (x !== l.x || y !== l.y) {
            l.el.style.transform = `translate3d(${x}px, ${y}px, 0)`;
            l.x = x;
            l.y = y;
            const mode = this.width < 640 ? 'center' : x > this.width - 300 ? 'flip' : '';
            if (mode !== l.mode) {
              l.el.classList.toggle('is-flip', mode === 'flip');
              l.el.classList.toggle('is-center', mode === 'center');
              l.mode = mode;
            }
          }
        }
      }
      if (show !== l.shown) {
        l.el.classList.toggle('is-shown', show);
        l.shown = show;
      }
      l.el.classList.toggle('is-hot', show && this.hoverIsland === l.island);
    }
  }

  // ---------- events ----------

  private onResize = () => {
    this.resize();
    this.dirty = 2;
  };
  private onVisibility = () => (document.hidden ? this.stop() : this.start());
  private onContextLost = (e: Event) => {
    e.preventDefault();
    this.stop();
    this.opts.onFallback();
  };

  private pick(clientX: number, clientY: number): THREE.Intersection | undefined {
    const r = this.canvas.getBoundingClientRect();
    this.ndc.set(((clientX - r.left) / r.width) * 2 - 1, -((clientY - r.top) / r.height) * 2 + 1);
    this.raycaster.setFromCamera(this.ndc, this.camera);
    return this.raycaster.intersectObjects(this.proxies, false)[0];
  }

  private inSceneRect(x: number, y: number) {
    const r = this.rect;
    return x >= r.left && x <= r.right && y >= r.top && y <= r.bottom;
  }

  private onPointerDown = (e: PointerEvent) => {
    const d = this.down;
    d.x = d.lastX = e.clientX;
    d.y = d.lastY = e.clientY;
    d.id = e.pointerId;
    d.type = e.pointerType;
    d.moved = 0;
    d.pending = false;
    if (e.pointerType === 'mouse') {
      if (e.button !== 0) return;
      this.director.dragging = true;
      this.canvas.setPointerCapture(e.pointerId);
    } else {
      // touch: look-around only for horizontal drags that start on the island
      d.pending = this.inSceneRect(e.clientX, e.clientY);
    }
  };

  private onPointerMove = (e: PointerEvent) => {
    if (e.pointerType === 'mouse') {
      this.director.pointerX = (e.clientX / window.innerWidth) * 2 - 1;
      this.director.pointerY = -((e.clientY / window.innerHeight) * 2 - 1);
    }
    const d = this.down;
    if (e.pointerId === d.id) {
      const dx = e.clientX - d.lastX;
      const dy = e.clientY - d.lastY;
      d.moved = Math.max(d.moved, Math.hypot(e.clientX - d.x, e.clientY - d.y));
      if (d.pending) {
        const tx = Math.abs(e.clientX - d.x);
        const ty = Math.abs(e.clientY - d.y);
        if (tx > 8 && tx > ty) {
          d.pending = false;
          this.director.dragging = true;
          this.canvas.setPointerCapture(e.pointerId);
        } else if (ty > 8) d.pending = false;
      }
      if (this.director.dragging) {
        this.director.dragBy(dx, d.type === 'mouse' ? dy : 0, this.now());
        this.dirty = 2;
      }
      d.lastX = e.clientX;
      d.lastY = e.clientY;
    }
    if (e.pointerType === 'mouse' && e.target === this.canvas && !this.director.dragging && this.now() - this.lastHover > 0.08) {
      this.lastHover = this.now();
      const hit = this.pick(e.clientX, e.clientY);
      const isl = (hit?.object.userData.island as Island | undefined) ?? null;
      this.hoverIsland = isl;
      this.canvas.style.cursor = isl ? 'pointer' : 'grab';
      if (hit && isl) isl.hover(hit.object.userData.kind as PickKind, hit.point);
    }
  };

  private endDrag(e: PointerEvent) {
    if (this.director.dragging) this.director.release(this.now());
    if (this.canvas.hasPointerCapture(e.pointerId)) this.canvas.releasePointerCapture(e.pointerId);
    this.down.id = -1;
    this.down.pending = false;
  }

  private onPointerUp = (e: PointerEvent) => {
    const moved = this.down.moved;
    this.endDrag(e);
    if (moved < 6) {
      const hit = this.pick(e.clientX, e.clientY);
      const isl = hit?.object.userData.island as Island | undefined;
      if (hit && isl) {
        const station = isl.click(hit.object.userData.kind as PickKind, hit.point);
        this.dirty = 2;
        this.opts.onStation(station);
      }
    }
  };

  private onPointerCancel = (e: PointerEvent) => this.endDrag(e);

  private bind() {
    window.addEventListener('resize', this.onResize);
    document.addEventListener('visibilitychange', this.onVisibility);
    this.canvas.addEventListener('webglcontextlost', this.onContextLost);
    window.addEventListener('pointermove', this.onPointerMove, { passive: true });
    this.canvas.addEventListener('pointerdown', this.onPointerDown);
    this.canvas.addEventListener('pointerup', this.onPointerUp);
    this.canvas.addEventListener('pointercancel', this.onPointerCancel);
  }

  // ---------- loop ----------

  private resize() {
    const w = this.canvas.clientWidth || window.innerWidth;
    const h = this.canvas.clientHeight || window.innerHeight;
    const cap = this.opts.tier === 'B' || this.degraded ? 1.5 : 2;
    const dpr = Math.min(window.devicePixelRatio || 1, cap);
    const wasPortrait = this.portrait;
    this.width = w;
    this.height = h;
    this.portrait = w / h < 0.8;
    this.wide = !this.portrait && w >= 768;
    this.renderer.setPixelRatio(dpr);
    this.dpr.value = dpr;
    this.renderer.setSize(w, h, false);
    this.camera.aspect = w / h;
    if (wasPortrait !== this.portrait && this.director && !this.director.moving) this.director.cut(this.director.station);
  }

  private start() {
    if (this.running) return;
    this.running = true;
    this.clock.start();
    const loop = () => {
      if (!this.running) return;
      this.raf = requestAnimationFrame(loop);
      this.frame(Math.min(0.05, this.clock.getDelta()));
    };
    this.raf = requestAnimationFrame(loop);
  }

  private stop() {
    this.running = false;
    cancelAnimationFrame(this.raf);
    this.clock.stop();
  }

  private frame(dt: number) {
    this.time += dt;
    const reduced = this.opts.reduced;
    const t = this.time;
    const ctx = this.ctx;
    ctx.dt = dt;
    ctx.time = t;

    if (this.t0 < 0) this.t0 = performance.now();
    this.director.update(this.now(), reduced);
    const { progress } = this.director;
    if (!this.arrived && progress < 0) {
      this.arrived = true;
      const id = islandOf(this.input.station);
      if (this.input.station === 'I2') this.islands[id].onArrive();
    }

    // layout: island in the right 60% on wide screens, upper 30% on portrait
    const background = this.input.section === 'work' || this.input.section === 'stack';
    const goalX = this.wide && !background ? (this.input.station === 'overview' ? -0.08 : -0.18) : 0;
    const goalY = this.portrait ? 0.2 : 0;
    const k = reduced ? 1 : 1 - Math.exp(-dt * 4);
    this.offX += (goalX - this.offX) * k;
    this.offY += (goalY - this.offY) * k;
    this.camera.setViewOffset(this.width, this.height, this.offX * this.width, this.offY * this.height, this.width, this.height);

    // fog thins with camera distance so the overview stays legible; single-island views keep spec density 0.016
    const dist = this.camera.position.distanceTo(this.director.target);
    this.fog.density = 0.016 * Math.min(1, 14 / Math.max(dist, 1));

    for (const isl of this.list) isl.frame(ctx);

    if (this.sharedLight) {
      const isl = this.islands[islandOf(this.input.station)];
      this.v.copy(isl.root.position);
      this.v.y += 3.5;
      this.sharedLight.position.lerp(this.v, k);
      this.sharedLight.color.lerp(this.tmpColor.set(isl.config.accent), k);
    }

    this.updateRoutes(t, progress, reduced);
    this.updateLabels();

    this.rectTimer += dt;
    if (this.rectTimer > 0.25) {
      this.rectTimer = 0;
      this.computeSceneRect();
      if (this.arrived) this.ensureProxySize();
    }

    if (!reduced || this.director.moving || this.dirty > 0) {
      this.renderer.render(this.scene, this.camera);
      if (this.dirty > 0) this.dirty--;
    }

    // Tier A → lighter rendering if frames stay slow (> 22 ms) for 1 s
    if (this.opts.tier === 'A' && !this.degraded && t > 3) {
      this.sample += dt;
      if (dt > 0.022) this.slow += dt;
      if (this.sample >= 1) {
        if (this.slow > 0.8) this.degrade();
        this.sample = 0;
        this.slow = 0;
      }
    }
  }

  private updateRoutes(t: number, progress: number, reduced: boolean) {
    const from = this.director.from;
    const to = this.director.station;
    const ia = ORDER.indexOf(islandOf(from));
    const ib = ORDER.indexOf(islandOf(to));
    const flying = progress >= 0 && from !== 'overview' && to !== 'overview' && ia !== ib;
    // position along the I1 → I2 → I3 chain, in segment units
    const pathPos = ia + progress * (ib - ia);
    this.routes.forEach((r, i) => {
      if (!reduced && this.opts.intro) r.uniforms.uReveal.value = clamp01((this.now() - 0.25 * i) / 0.6);
      const onLeg = flying && i >= Math.min(ia, ib) && i < Math.max(ia, ib);
      r.uniforms.uBase.value += ((onLeg ? 0.6 : 0.18) - r.uniforms.uBase.value) * 0.1;
      if (reduced) r.uniforms.uPulse.value = -1;
      else if (onLeg) r.uniforms.uPulse.value = pathPos - i;
      else r.uniforms.uPulse.value = (t / 3.5 + i * 0.5) % 1;
    });
  }

  /** Screen rect of the current island (union of all three on the overview). */
  private computeSceneRect() {
    const r = this.rect;
    r.left = r.top = Infinity;
    r.right = r.bottom = -Infinity;
    for (const isl of this.list) {
      if (!isl.active) continue;
      for (let c = 0; c < 8; c++) {
        this.v
          .set(c & 1 ? 4.2 : -4.2, c & 2 ? 3.2 : -4.7, c & 4 ? 4.2 : -4.2)
          .add(isl.root.position)
          .project(this.camera);
        if (this.v.z > 1) continue;
        const x = (this.v.x * 0.5 + 0.5) * this.width;
        const y = (-this.v.y * 0.5 + 0.5) * this.height;
        r.left = Math.min(r.left, x);
        r.right = Math.max(r.right, x);
        r.top = Math.min(r.top, y);
        r.bottom = Math.max(r.bottom, y);
      }
    }
    if (!Number.isFinite(r.left)) r.left = r.top = r.right = r.bottom = -1;
    this.opts.onSceneRect(r);
  }

  /** Spec §3.4: click proxies of the current island are at least 44 CSS px on screen. */
  private ensureProxySize() {
    const tanHalf = Math.tan((this.camera.fov * DEG) / 2);
    for (const p of this.proxies) {
      const radius = p.userData.radius as number | undefined;
      const isl = p.userData.island as Island;
      if (!radius || !isl.active) continue;
      p.getWorldPosition(this.v);
      const dist = this.v.distanceTo(this.camera.position);
      const px = ((2 * radius) / (2 * dist * tanHalf)) * this.height;
      p.scale.setScalar(px < 44 ? 44 / px : 1);
    }
  }

  private degrade() {
    this.degraded = true;
    this.stars.visible = false;
    this.list.forEach((i) => i.degrade());
    this.resize();
  }
}
