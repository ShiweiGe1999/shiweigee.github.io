import { useSyncExternalStore } from 'react';
import type { StationId } from '../data/resume';

export type SectionId = 'hero' | 'experience' | 'work' | 'stack' | 'contact';
export type Tier = 'A' | 'B' | 'C';

export interface SceneState {
  section: SectionId;
  /** Station of the experience card crossing the viewport middle. */
  expStation: StationId;
  tier: Tier;
  cleanRead: boolean;
  /** Experience ids highlighted from the Tech Stack matrix. */
  highlightExperiences: string[];
  highlightProjects: string[];
  highlightLabel: string | null;
}

type Listener = () => void;

let state: SceneState = {
  section: 'hero',
  expStation: 'I1',
  tier: 'C',
  cleanRead: false,
  highlightExperiences: [],
  highlightProjects: [],
  highlightLabel: null,
};
const listeners = new Set<Listener>();

export const sceneStore = {
  get: () => state,
  set(patch: Partial<SceneState>) {
    let changed = false;
    for (const k of Object.keys(patch) as (keyof SceneState)[]) {
      if (state[k] !== patch[k]) changed = true;
    }
    if (!changed) return;
    state = { ...state, ...patch };
    listeners.forEach((l) => l());
  },
  subscribe(l: Listener) {
    listeners.add(l);
    return () => {
      listeners.delete(l);
    };
  },
};

export function useScene<T>(selector: (s: SceneState) => T): T {
  return useSyncExternalStore(sceneStore.subscribe, () => selector(sceneStore.get()));
}

/** Camera station implied by the page position (spec §3.1). */
export function cameraStation(s: SceneState): StationId {
  if (s.section === 'experience') return s.expStation;
  if (s.section === 'work' || s.section === 'stack') return 'overview';
  return 'I1';
}

/**
 * Screen rect (CSS px) of the active island, written by the 3D engine about
 * every 250 ms; read by cards for the "text always wins" overlap check.
 * Mutable on purpose: no React renders.
 */
export const sceneRect = { left: 0, top: 0, right: 0, bottom: 0, valid: false };

/** Scroll lock while a station switch scrolls the page (keeps the flight target stable). */
export const scrollLock = { until: 0, anchor: '' };

/** Scroll to an experience card and fly there at once (switcher, island clicks). */
export function goToStation(anchor: string, station: StationId) {
  const el = document.getElementById(anchor);
  // held until the target card reaches the viewport middle (or 3 s pass)
  scrollLock.until = performance.now() + 3000;
  scrollLock.anchor = anchor;
  sceneStore.set({ section: 'experience', expStation: station });
  if (!el) return;
  const reduce = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  // portrait phones: card sits in the lower half, island stays visible above it (spec §3.4)
  const portrait = window.innerWidth / window.innerHeight < 0.8;
  el.scrollIntoView({ behavior: reduce ? 'auto' : 'smooth', block: portrait ? 'end' : 'center' });
}
