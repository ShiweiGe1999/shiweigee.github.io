import type { Tier } from './store';

function hasWebGL2(): boolean {
  try {
    const canvas = document.createElement('canvas');
    return !!canvas.getContext('webgl2');
  } catch {
    return false;
  }
}

export function prefersReducedMotion(): boolean {
  return typeof window !== 'undefined' && !!window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
}

/**
 * Spec V2 §3.7
 * A · Full   desktop, WebGL2, >= 6 cores
 * B · Lite   mobile / small screens / weaker devices with WebGL2
 * C · Static ?tier=C, no WebGL2 (Three.js r170 needs it), or Save-Data
 * prefers-reduced-motion keeps 3D as a still frame with direct cuts (handled in the engine).
 */
export function detectTier(): Tier {
  if (typeof window === 'undefined') return 'C';
  const params = new URLSearchParams(window.location.search);
  const forced = params.get('tier');
  if (forced === 'A' || forced === 'B' || forced === 'C') return forced;

  const nav = navigator as Navigator & { connection?: { saveData?: boolean } };
  if (nav.connection?.saveData) return 'C';
  if (!hasWebGL2()) return 'C';

  const coarse = window.matchMedia?.('(pointer: coarse)').matches;
  const small = window.innerWidth < 900;
  const cores = navigator.hardwareConcurrency ?? 8;
  if (!coarse && !small && cores >= 6) return 'A';
  return 'B';
}

/** Clean Read starts on with ?read=clean or a saved preference. */
export function initialCleanRead(): boolean {
  if (typeof window === 'undefined') return false;
  const p = new URLSearchParams(window.location.search).get('read');
  if (p === 'clean') return true;
  if (p === '3d') return false;
  try {
    return window.localStorage.getItem('cleanRead') === '1';
  } catch {
    return false;
  }
}

export function persistCleanRead(on: boolean) {
  try {
    window.localStorage.setItem('cleanRead', on ? '1' : '0');
  } catch {
    /* storage blocked: URL still carries the state */
  }
  const url = new URL(window.location.href);
  if (on) url.searchParams.set('read', 'clean');
  else url.searchParams.delete('read');
  window.history.replaceState(null, '', url.toString());
}
