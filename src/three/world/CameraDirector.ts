import * as THREE from 'three';
import type { StationId } from '../../data/resume';
import { clamp01, DEG, easeInOutCubic, easeInOutSine } from './util';

/** Writes the live pose (camera position + look target) of a station. */
export type PoseResolver = (station: StationId, pos: THREE.Vector3, target: THREE.Vector3) => void;

const UP = new THREE.Vector3(0, 1, 0);

/** Spec §1.8–1.9: station poses, interruptible CatmullRom flights, drag look-around, parallax. */
export class CameraDirector {
  station: StationId = 'overview';
  /** Scripted pose before drag / parallax offsets. */
  private readonly pos = new THREE.Vector3();
  readonly target = new THREE.Vector3();
  private readonly fromPos = new THREE.Vector3();
  private readonly fromTarget = new THREE.Vector3();
  private readonly toPos = new THREE.Vector3();
  private readonly toTarget = new THREE.Vector3();
  private readonly livePos = new THREE.Vector3();
  private readonly liveTarget = new THREE.Vector3();
  private readonly tmp = new THREE.Vector3();
  private readonly side = new THREE.Vector3();
  private readonly sph = new THREE.Spherical();
  private readonly curve = new THREE.CatmullRomCurve3([new THREE.Vector3(), new THREE.Vector3(), new THREE.Vector3()]);
  private flight: { start: number; dur: number } | null = null;
  /** Flight progress 0..1 while flying, else -1. */
  progress = -1;
  from: StationId = 'overview';
  private fov = 40;

  // drag look-around (radians) and pointer parallax
  private az = 0;
  private pol = 0;
  private azGoal = 0;
  private polGoal = 0;
  private releasedAt = -100;
  dragging = false;
  private parX = 0;
  private parY = 0;
  pointerX = 0;
  pointerY = 0;
  parallax = true;

  constructor(
    private readonly camera: THREE.PerspectiveCamera,
    private readonly resolve: PoseResolver,
  ) {}

  /** Jump without flying (reduced motion, first frame). */
  cut(station: StationId) {
    this.station = station;
    this.flight = null;
    this.progress = -1;
    this.resolve(station, this.pos, this.target);
  }

  flyTo(station: StationId, now: number, dur: number) {
    if (station === this.station && !this.flight) return;
    this.from = this.station;
    this.station = station;
    this.fromPos.copy(this.pos);
    this.fromTarget.copy(this.target);
    this.resolve(station, this.toPos, this.toTarget);
    const pts = this.curve.points;
    pts[0].copy(this.fromPos);
    pts[2].copy(this.toPos);
    this.tmp.subVectors(this.toPos, this.fromPos);
    this.side.crossVectors(this.tmp, UP);
    if (this.side.lengthSq() > 1e-6) this.side.normalize();
    pts[1].addVectors(this.fromPos, this.toPos).multiplyScalar(0.5).addScaledVector(UP, 7).addScaledVector(this.side, 4);
    this.flight = { start: now, dur };
    this.progress = 0;
  }

  dragBy(dx: number, dy: number, now: number) {
    this.azGoal = Math.max(-25 * DEG, Math.min(25 * DEG, this.azGoal - dx * 0.004));
    this.polGoal = Math.max(-10 * DEG, Math.min(10 * DEG, this.polGoal - dy * 0.003));
    this.releasedAt = now;
  }

  release(now: number) {
    this.dragging = false;
    this.releasedAt = now;
  }

  /** True while anything moves (used to render on demand under reduced motion). */
  get moving() {
    return !!this.flight || this.dragging || Math.abs(this.az - this.azGoal) > 1e-4 || Math.abs(this.pol - this.polGoal) > 1e-4;
  }

  update(now: number, reduced: boolean) {
    if (this.flight) {
      const t = clamp01((now - this.flight.start) / this.flight.dur);
      const pe = easeInOutCubic(t);
      this.curve.getPoint(pe, this.pos);
      // the end pose may move (satellite orbit): blend in the drift
      this.resolve(this.station, this.livePos, this.liveTarget);
      this.pos.addScaledVector(this.tmp.subVectors(this.livePos, this.toPos), pe);
      this.target.lerpVectors(this.fromTarget, this.liveTarget, easeInOutSine(t));
      this.fov = 40 + 6 * Math.sin(Math.PI * t);
      this.progress = t;
      if (t >= 1) {
        this.flight = null;
        this.progress = -1;
      }
    } else {
      this.resolve(this.station, this.pos, this.target);
      this.fov = 40;
    }

    if (!this.dragging && now - this.releasedAt > 2.5) {
      this.azGoal = 0;
      this.polGoal = 0;
    }
    const damp = reduced ? 1 : 0.08;
    this.az += (this.azGoal - this.az) * damp;
    this.pol += (this.polGoal - this.pol) * damp;
    if (this.parallax && !reduced) {
      this.parX += (this.pointerX * 2 * DEG - this.parX) * 0.06;
      this.parY += (this.pointerY * 2 * DEG - this.parY) * 0.06;
    }

    this.sph.setFromVector3(this.tmp.subVectors(this.pos, this.target));
    this.sph.theta += this.az - this.parX;
    this.sph.phi = Math.max(0.15, Math.min(Math.PI / 2 - 0.02, this.sph.phi - this.pol + this.parY));
    this.camera.position.setFromSpherical(this.sph).add(this.target);
    this.camera.lookAt(this.target);
    this.camera.fov = this.fov;
  }
}
