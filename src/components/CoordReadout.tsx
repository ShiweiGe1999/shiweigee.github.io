import { formatCoord, islandOf, islands } from '../data/islands';
import { cameraStation, useScene } from '../lib/store';

/** Live coordinate readout (bottom corner); follows the current island. */
export function CoordReadout() {
  const section = useScene((s) => s.section);
  const station = useScene(cameraStation);
  const clean = useScene((s) => s.cleanRead);
  const cfg = islands[islandOf(station)];
  const visible = !clean && (section === 'hero' || section === 'experience') && station !== 'overview';

  return (
    <div
      aria-hidden="true"
      className={`pointer-events-none fixed bottom-6 left-8 z-30 hidden font-mono text-[13px] text-ink-tertiary transition-opacity duration-300 lg:block ${
        visible ? 'opacity-100' : 'opacity-0'
      }`}
    >
      {formatCoord(cfg.lat, cfg.lon)} · {cfg.city}
    </div>
  );
}
