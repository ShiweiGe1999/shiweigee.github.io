import { islandOf, islandOrder, islands, stationForAnchor } from '../data/islands';
import { goToStation, useScene } from '../lib/store';

/** Spec §3.4–3.5: island quick switcher — bottom capsule on portrait phones, vertical dots on the right elsewhere. */
export function StationSwitcher() {
  const section = useScene((s) => s.section);
  const station = useScene((s) => s.expStation);
  const clean = useScene((s) => s.cleanRead);
  const show = !clean && (section === 'hero' || section === 'experience');
  const current = section === 'hero' ? 'I1' : station === 'overview' ? null : islandOf(station);

  return (
    <nav aria-label="Career stations" className={`station-switcher ${show ? '' : 'is-hidden'}`}>
      <ul className="station-list">
        {islandOrder.map((id) => {
          const cfg = islands[id];
          const on = current === id;
          return (
            <li key={id}>
              <a
                href={`#${cfg.anchor}`}
                className={`station-pill ${on ? 'is-current' : ''}`}
                style={{ ['--pill-accent' as string]: cfg.accent }}
                aria-current={on ? 'location' : undefined}
                onClick={(e) => {
                  e.preventDefault();
                  goToStation(cfg.anchor, stationForAnchor[cfg.anchor]);
                }}
              >
                <span className="station-dot" aria-hidden="true" />
                <span className="station-label">{cfg.short}</span>
              </a>
            </li>
          );
        })}
      </ul>
    </nav>
  );
}
