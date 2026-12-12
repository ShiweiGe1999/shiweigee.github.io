import { useState } from 'react';
import { experienceShortName, skillGroups, skillUsage, type Skill } from '../data/resume';
import { sceneStore, useScene } from '../lib/store';
import { useReveal } from '../hooks/useReveal';

function usageCaption(skill: Skill): string {
  const u = skillUsage(skill);
  const names = [
    ...new Set([...u.experiences.map(experienceShortName), ...u.projects.map((p) => p.title.split(' — ')[0])]),
  ];
  return names.length ? `Used at: ${names.join(' · ')}` : 'Core skill · not tied to a listed role or project';
}

function highlight(skill: Skill | null) {
  if (!skill) {
    sceneStore.set({ highlightExperiences: [], highlightProjects: [], highlightLabel: null });
    return;
  }
  const u = skillUsage(skill);
  sceneStore.set({
    highlightExperiences: u.experiences.map((c) => c.id),
    highlightProjects: u.projects.map((p) => p.id),
    highlightLabel: skill.label,
  });
}

export function Stack() {
  const header = useReveal<HTMLDivElement>();
  const grid = useReveal<HTMLDivElement>();
  const [pinned, setPinned] = useState<Skill | null>(null);
  const [hovered, setHovered] = useState<Skill | null>(null);
  const [openGroup, setOpenGroup] = useState(0);
  const label = useScene((s) => s.highlightLabel);

  const current = hovered ?? pinned;

  const enter = (s: Skill) => {
    setHovered(s);
    highlight(s);
  };
  const leave = () => {
    setHovered(null);
    highlight(pinned);
  };
  const toggle = (s: Skill) => {
    const next = pinned?.label === s.label ? null : s;
    setPinned(next);
    highlight(next ?? (hovered && hovered.label !== s.label ? hovered : null));
  };

  return (
    <section id="stack" aria-labelledby="stack-title" className="pointer-events-auto relative section-pad">
      <div className="container-page">
        <div ref={header.ref} className={`${header.reveal} max-w-[640px]`}>
          <p className="eyebrow text-ink-tertiary">03 · Tech Stack &amp; Systems</p>
          <h2 id="stack-title" className="display-l mt-4">
            Tech stack.
          </h2>
          <p className="body-l mt-4 text-ink-secondary">What I reach for, and where I've used it.</p>
        </div>

        <div className="glass glass-strong mt-12 flex min-h-[72px] items-center px-6 py-4 md:px-8" aria-live="polite">
          <p className="mono text-ink-secondary">
            {current ? (
              <>
                <span className="text-accent">{current.label}</span>
                <span className="text-ink-tertiary"> — </span>
                {usageCaption(current)}
              </>
            ) : (
              <span className="text-ink-tertiary">Hover or select a skill to see where it was used. Selected skills stay lit in the Experience and Work sections.</span>
            )}
          </p>
        </div>

        <div ref={grid.ref} className={`${grid.reveal} mt-6 grid grid-cols-1 gap-x-8 md:grid-cols-2 lg:grid-cols-4`}>
          {skillGroups.map((g, gi) => {
            const open = openGroup === gi;
            const panelId = `skills-${gi}`;
            return (
              <div key={g.title} className="border-t border-[var(--line)] md:border-t-0">
                <h3 className="md:hidden">
                  <button
                    type="button"
                    className="flex min-h-[56px] w-full items-center justify-between text-left"
                    aria-expanded={open}
                    aria-controls={panelId}
                    onClick={() => setOpenGroup(open ? -1 : gi)}
                  >
                    <span className="eyebrow text-ink-secondary">{g.title}</span>
                    <span aria-hidden="true" className={`mono text-ink-tertiary transition-transform ${open ? 'rotate-45' : ''}`}>
                      +
                    </span>
                  </button>
                </h3>
                <h3 className="eyebrow hidden pb-4 pt-8 text-ink-secondary md:block">{g.title}</h3>
                <ul id={panelId} className={`${open ? 'block' : 'hidden'} pb-4 md:block`}>
                  {g.skills.map((s) => {
                    const selected = pinned?.label === s.label;
                    const lit = label === s.label;
                    return (
                      <li key={s.label} className="border-b border-[var(--line)]">
                        <button
                          type="button"
                          aria-pressed={selected}
                          onMouseEnter={() => enter(s)}
                          onMouseLeave={leave}
                          onFocus={() => enter(s)}
                          onBlur={leave}
                          onClick={() => toggle(s)}
                          className={`mono flex min-h-[44px] w-full items-center justify-between gap-3 py-2.5 text-left text-[14px] transition-colors duration-150 ${
                            lit ? 'text-accent' : 'text-ink-primary hover:text-accent'
                          }`}
                        >
                          <span>{s.label}</span>
                          {selected && <span className="h-1.5 w-1.5 shrink-0 rounded-full bg-accent" aria-hidden="true" />}
                        </button>
                      </li>
                    );
                  })}
                </ul>
              </div>
            );
          })}
        </div>
      </div>
    </section>
  );
}
