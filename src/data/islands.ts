import type { StationId } from './resume';

export type IslandId = 'I1' | 'I2' | 'I3';

export interface IslandConfig {
  id: IslandId;
  name: string;
  short: string; // switcher label
  anchor: string; // experience card id
  position: [number, number, number];
  phase: number;
  accent: string;
  accent2: string;
  lat: number;
  lon: number;
  city: string;
}

/** World layout, spec §1.1. */
export const islands: Record<IslandId, IslandConfig> = {
  I1: {
    id: 'I1',
    name: 'Bay Area · Google Maps Platform',
    short: 'Google',
    anchor: 'exp-google',
    position: [0, 0, 0],
    phase: 0,
    accent: '#7DD3FC',
    accent2: '#5EEAD4',
    lat: 37.3861,
    lon: -122.0839,
    city: 'MOUNTAIN VIEW, CA',
  },
  I2: {
    id: 'I2',
    name: 'Seattle · AWS Lambda Console',
    short: 'AWS',
    anchor: 'exp-aws-lambda',
    position: [-18, 3, -16],
    phase: 2.1,
    accent: '#FFB454',
    accent2: '#FFD9A0',
    lat: 47.6062,
    lon: -122.3321,
    city: 'SEATTLE, WA',
  },
  I3: {
    id: 'I3',
    name: 'Philadelphia · UPenn Computational Science',
    short: 'Penn',
    anchor: 'exp-upenn',
    position: [16, -1, -34],
    phase: 4.2,
    accent: '#A5B4FC',
    accent2: '#C4B5FD',
    lat: 39.9522,
    lon: -75.1932,
    city: 'PHILADELPHIA, PA',
  },
};

export const islandOrder: IslandId[] = ['I1', 'I2', 'I3'];

/** Station → island that owns its colour and coordinates. */
export function islandOf(station: StationId): IslandId {
  if (station === 'I2' || station === 'I2sat') return 'I2';
  if (station === 'I3') return 'I3';
  return 'I1';
}

/** Experience card / block id → camera station (spec §3.2). */
export const stationForAnchor: Record<string, StationId> = {
  'exp-google': 'I1',
  'exp-aws-lambda': 'I2',
  'exp-upenn': 'I3',
  'exp-aws-intern': 'I2sat',
  earlier: 'overview',
};

export const anchorForStation: Record<StationId, string> = {
  I1: 'exp-google',
  I2: 'exp-aws-lambda',
  I3: 'exp-upenn',
  I2sat: 'exp-aws-intern',
  overview: 'earlier',
};

export function formatCoord(lat: number, lon: number): string {
  return `${Math.abs(lat).toFixed(4)}° ${lat >= 0 ? 'N' : 'S'} · ${Math.abs(lon).toFixed(4)}° ${lon >= 0 ? 'E' : 'W'}`;
}
