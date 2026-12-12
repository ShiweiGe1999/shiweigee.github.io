import { useEffect, useRef } from 'react';
import { islandOf, islands, stationForAnchor } from '../data/islands';
import { earlier, experiences, skillGroups, type Experience as Exp } from '../data/resume';
import { useReveal } from '../hooks/useReveal';
import { sceneRect, sceneStore, scrollLock, useScene } from '../lib/store';
import { IslandsFallback } from './IslandsFallback';

function ExperienceCard({ e, index, hit, hitTags }: { e: Exp; index: number; hit: boolean; hitTags: string[] }) {
  const { ref, reveal } = useReveal<HTMLElement>();
  const accent = islands[islandOf(e.station)].accent;
  const titleId = `${e.id}-title`;
  return (
    <article
      ref={ref}
      aria-labelledby={titleId}
      data-exp-card
      style={{ ['--card-accent' as string]: accent }}
      className={`${reveal} exp-card glass p-6 md:p-8 ${hit ? 'is-hit' : ''}`}
    >
      <p className="mono flex flex-wrap items-center gap-x-3 gap-y-1 text-ink-tertiary">
        <span className="inline-flex items-center gap-2 text-ink-secondary">
          <span className="card-dot" aria-hidden="true" />
          {String(index + 1).padStart(2, '0')}
        </span>
        <span>{e.meta}</span>
      </p>
      <h3 id={titleId} className="title mt-4 text-ink-primary">
        {e.title} <span className="text-ink-secondary">· {e.org}</span>
        {e.current && (
          <span className="now-badge ml-3 align-middle">
            <span aria-hidden="true" className="now-dot" />
            NOW
          </span>
        )}
      </h3>
      {e.team && <p className="mt-2 text-ink-secondary">{e.team}</p>}
      {e.subline && (
        <p className="mt-2 text-ink-secondary">
          {e.subline.text} <span className="mono whitespace-nowrap text-ink-tertiary">· {e.subline.dates}</span>
        </p>
      )}
      {e.highlight && <p className="mt-4 max-w-[60ch] text-ink-primary/90">{e.highlight}</p>}
      {e.tags.length > 0 && (
        <ul className="mt-5 flex flex-wrap gap-2" aria-label="Skills">
          {e.tags.map((t) => (
            <li key={t} className="tag" data-hit={hitTags.includes(t) ? 'true' : undefined}>
              {t}
            </li>
          ))}
        </ul>
      )}
    </article>
  );
}

export function Experience() {
  const tier = useScene((s) => s.tier);
  const clean = useScene((s) => s.cleanRead);
  const station = useScene((s) => s.expStation);
  const highlight = useScene((s) => s.highlightExperiences);
  const highlightLabel = useScene((s) => s.highlightLabel);
  const header = useReveal<HTMLDivElement>();
  const listRef = useRef<HTMLDivElement>(null);

  const hitTagsFor = (e: Exp) => {
    if (!highlightLabel || !highlight.includes(e.id)) return [];
    for (const g of skillGroups) {
      const s = g.skills.find((x) => x.label === highlightLabel);
      if (s) return e.tags.filter((t) => s.match.includes(t));
    }
    return [];
  };

  // Station = the card crossing the viewport middle (spec §3.2, -45% / -45% band).
  // Also: "text always wins" — on desktop, cards that overlap the island switch to a solid fill.
  useEffect(() => {
    const root = listRef.current;
    if (!root) return;
    const targets = Array.from(root.querySelectorAll<HTMLElement>('[data-station-anchor]'));
    const cards = Array.from(root.querySelectorAll<HTMLElement>('[data-exp-card]'));
    let raf = 0;
    const crossesMiddle = (el: HTMLElement) => {
      const r = el.getBoundingClientRect();
      const mid = window.innerHeight / 2;
      const band = window.innerHeight * 0.05;
      return r.top <= mid + band && r.bottom >= mid - band;
    };
    const sync = () => {
      raf = 0;
      if (sceneStore.get().section !== 'experience') return;
      if (performance.now() < scrollLock.until) {
        const goal = document.getElementById(scrollLock.anchor);
        if (!goal || !crossesMiddle(goal)) return;
        scrollLock.until = 0;
      }
      for (const el of targets) {
        if (crossesMiddle(el)) {
          sceneStore.set({ expStation: stationForAnchor[el.id] });
          break;
        }
      }
    };
    const overlap = () => {
      const desktop = window.innerWidth >= 1024;
      for (const c of cards) {
        let over = false;
        if (desktop && sceneRect.valid) {
          const r = c.getBoundingClientRect();
          over = r.left < sceneRect.right && r.right > sceneRect.left && r.top < sceneRect.bottom && r.bottom > sceneRect.top;
        }
        c.classList.toggle('is-over-scene', over);
      }
    };
    const onScroll = () => {
      if (!raf) raf = requestAnimationFrame(sync);
    };
    const id = window.setInterval(() => {
      sync();
      overlap();
    }, 250);
    window.addEventListener('scroll', onScroll, { passive: true });
    return () => {
      window.clearInterval(id);
      window.removeEventListener('scroll', onScroll);
      cancelAnimationFrame(raf);
    };
  }, []);

  const isStatic = tier === 'C' && !clean;
  const activeIsland = station === 'overview' ? null : islandOf(station);

  return (
    <section id="experience" aria-labelledby="experience-title" className="pointer-events-none relative section-pad">
      <div className="container-page">
        <div ref={header.ref} className={`${header.reveal} scrim pointer-events-auto max-w-[560px]`}>
          <p className="eyebrow text-accent">01 · Experience &amp; Education</p>
          <h2 id="experience-title" className="display-l mt-4">
            Three islands, one route.
          </h2>
          <p className="body-l mt-4 text-ink-secondary">Maps, cloud, and the math underneath.</p>
        </div>

        {isStatic && (
          <div aria-hidden="true" className="pointer-events-none sticky top-16 z-10 -mx-5 mt-10 bg-void/90 px-5 py-2 backdrop-blur md:hidden">
            <IslandsFallback active={activeIsland} className="mx-auto h-[120px] w-auto" />
          </div>
        )}

        <div ref={listRef} className="relative mt-12 grid grid-cols-12 gap-6">
          <div className="col-span-12 md:col-span-7 lg:col-span-5">
            <ol className="flex flex-col">
              {experiences.map((e, i) => (
                <li
                  key={e.id}
                  id={e.id}
                  data-station-anchor
                  className="exp-item pointer-events-auto flex min-h-[78svh] items-end pb-24 pt-6 md:min-h-[85vh] md:items-center md:py-6"
                >
                  <div className="w-full">
                    <ExperienceCard e={e} index={i} hit={highlight.includes(e.id)} hitTags={hitTagsFor(e)} />
                  </div>
                </li>
              ))}
            </ol>

            <div id="earlier" data-station-anchor className="exp-item pointer-events-auto flex min-h-[60svh] items-center py-6">
              <div className="scrim w-full border-t border-[var(--line)] pt-6">
                <h3 className="eyebrow text-ink-secondary">Earlier foundation</h3>
                <ul className="mt-4 flex flex-col gap-4">
                  {earlier.map((x) => (
                    <li key={x.school} className="text-ink-secondary">
                      <span className="text-ink-primary">{x.degree}</span> · {x.school}
                      <span className="mono mt-1 block text-ink-tertiary">{x.meta}</span>
                    </li>
                  ))}
                </ul>
              </div>
            </div>
          </div>

          {isStatic && (
            <div aria-hidden="true" className="pointer-events-none hidden md:col-span-5 md:block lg:col-span-6 lg:col-start-7">
              <div className="sticky top-1/2 -translate-y-1/2">
                <IslandsFallback active={activeIsland} className="h-auto w-full" />
              </div>
            </div>
          )}
        </div>
      </div>
    </section>
  );
}
