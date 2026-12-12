import { credLine, profile } from '../data/resume';
import { useScene } from '../lib/store';
import { IslandsFallback } from './IslandsFallback';

export function Hero() {
  const tier = useScene((s) => s.tier);
  const clean = useScene((s) => s.cleanRead);
  const isStatic = tier === 'C' && !clean;

  return (
    <section id="hero" aria-labelledby="hero-name" className="pointer-events-none relative flex min-h-[100svh] items-end md:items-center">
      {isStatic && (
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-x-0 top-16 flex h-[36svh] items-center justify-center px-5 md:inset-y-0 md:left-auto md:right-0 md:top-0 md:h-auto md:w-[52vw] md:pr-10"
        >
          <IslandsFallback active="I1" className="h-full max-h-full w-full" />
        </div>
      )}
      <div className="hero-inner container-page relative w-full pb-28 pt-[46svh] md:pb-16 md:pt-28">
        <div className="hero-stagger scrim pointer-events-auto max-w-[600px]">
          <p className="eyebrow text-accent">{profile.eyebrow}</p>
          <h1 id="hero-name" className="mt-5 font-display text-[17px] font-semibold tracking-[-0.01em] text-ink-secondary">
            {profile.name}
          </h1>
          <p className="display-cred mt-3 text-ink-primary">
            {credLine.map((part, i) => (
              <span key={i} className={part.quiet ? 'text-ink-tertiary' : undefined}>
                {part.text}
              </span>
            ))}
          </p>
          <p className="mt-4 font-display text-[19px] font-medium text-ink-secondary">{profile.tagline}</p>
          <p className="mt-4 text-[16px] leading-relaxed text-ink-secondary md:text-[17px]">{profile.bio}</p>
          <div className="mt-8 flex flex-wrap items-center gap-x-7 gap-y-3">
            <a href="#experience" className="btn-primary">
              Explore the islands
            </a>
            <div className="flex items-center gap-5 text-[15px] text-ink-primary">
              <a className="link-underline inline-flex min-h-[44px] min-w-[44px] items-center justify-center" href={profile.github} target="_blank" rel="noreferrer">
                GitHub
              </a>
              <a className="link-underline inline-flex min-h-[44px] min-w-[44px] items-center justify-center" href={profile.linkedin} target="_blank" rel="noreferrer">
                LinkedIn
              </a>
              <a className="link-underline inline-flex min-h-[44px] min-w-[44px] items-center justify-center" href={`mailto:${profile.email}`}>
                Email
              </a>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}
