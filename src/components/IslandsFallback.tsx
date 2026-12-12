import { islands, islandOrder, type IslandId } from '../data/islands';

/** Isometric line art of one island: 7-sided mesa + rock cone + its symbol (spec §3.7 Tier C). */
function Glyph({ id }: { id: IslandId }) {
  const top: [number, number][] = [];
  for (let k = 0; k < 7; k++) {
    const a = (k / 7) * Math.PI * 2 + 0.25;
    top.push([Math.cos(a) * 90, Math.sin(a) * 34]);
  }
  const poly = (pts: [number, number][], dy = 0) => pts.map(([x, y]) => `${x.toFixed(1)},${(y + dy).toFixed(1)}`).join(' ');
  const front = top.filter(([, y]) => y > -6);
  const jag = [-10, 6, -4, 8];

  let symbol: JSX.Element;
  if (id === 'I1') {
    const blocks: [number, number, number][] = [
      [-46, 4, 14], [-28, -6, 26], [-12, 6, 40], [6, -4, 58], [22, 6, 34], [38, -2, 22], [54, 4, 12], [-4, 14, 20], [16, 16, 16],
    ];
    symbol = (
      <g>
        {blocks.map(([x, y, h], i) => (
          <path key={i} d={`M${x - 6} ${y} v${-h} h12 v${h} M${x - 6} ${y - h} l5 -4 h12 l-5 4 M${x + 6} ${y} v${-h} l5 -4 v${h}`} />
        ))}
        <path d="M-60 12 L-20 -10 L20 8 L66 -12" strokeDasharray="3 3" />
        <path d="M32 -2 v-78" />
        <circle cx="32" cy="-86" r="5" />
      </g>
    );
  } else if (id === 'I2') {
    const cubes: JSX.Element[] = [];
    for (let i = -3; i <= 3; i++)
      for (let j = -3; j <= 3; j++) {
        if (Math.hypot(i, j) > 3.2) continue;
        const x = (i - j) * 11;
        const y = (i + j) * 4.5 - 10 - (Math.abs(i + j) % 2) * 3;
        cubes.push(<path key={`${i}${j}`} d={`M${x} ${y - 4} l6 2.5 l-6 2.5 l-6 -2.5 z M${x - 6} ${y - 1.5} v4 l6 2.5 l6 -2.5 v-4`} />);
      }
    symbol = (
      <g>
        {cubes}
        <ellipse cx="0" cy="-14" rx="78" ry="18" strokeDasharray="2 4" />
        <circle cx="96" cy="-60" r="8" />
        <path d="M90 -55 L20 -20" strokeDasharray="2 3" />
      </g>
    );
  } else {
    symbol = (
      <g>
        {[70, 54, 38, 22, 8].map((r, i) => (
          <path
            key={r}
            d={`M${-r} ${-i * 5} C ${-r * 0.6} ${-i * 5 - r * 0.45}, ${r * 0.6} ${-i * 5 - r * 0.32}, ${r} ${-i * 5} C ${r * 0.6} ${-i * 5 + r * 0.42}, ${-r * 0.6} ${-i * 5 + r * 0.36}, ${-r} ${-i * 5}`}
          />
        ))}
      </g>
    );
  }

  return (
    <g>
      <polygon points={poly(top)} />
      <polyline points={poly(front, 14)} />
      {front.map(([x, y], i) => (
        <g key={i}>
          <path d={`M${x} ${y} v14`} />
          <path d={`M${x} ${y + 14} L${(x * 0.45 + jag[i % 4]).toFixed(1)} ${y * 0.4 + 70} L0 128`} strokeOpacity="0.6" />
        </g>
      ))}
      {symbol}
    </g>
  );
}

const PLACE: Record<IslandId, [number, number, number]> = {
  I1: [320, 250, 1.1],
  I2: [150, 120, 0.85],
  I3: [500, 95, 0.85],
};

/** Tier C: inline SVG of the three islands, decorative only. */
export function IslandsFallback({ active, className = '' }: { active: IslandId | null; className?: string }) {
  return (
    <svg viewBox="0 0 640 420" className={className} aria-hidden="true" focusable="false" fill="none" strokeLinecap="round" strokeLinejoin="round">
      <path d="M320 150 Q 240 40 150 60 M150 60 Q 330 -20 500 40" stroke="#A1A1A6" strokeOpacity="0.35" strokeDasharray="4 5" strokeWidth="1.25" />
      {islandOrder.map((id) => {
        const [x, y, s] = PLACE[id];
        const dim = active !== null && active !== id;
        return (
          <g
            key={id}
            transform={`translate(${x} ${y}) scale(${s})`}
            stroke={islands[id].accent}
            strokeWidth={1.25 / s}
            opacity={dim ? 0.35 : 1}
            style={{ transition: 'opacity 320ms' }}
          >
            <Glyph id={id} />
          </g>
        );
      })}
    </svg>
  );
}
