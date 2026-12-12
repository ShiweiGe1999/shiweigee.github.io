import { useEffect, useRef, useState } from 'react';
import { profile } from '../data/resume';
import { useReveal } from '../hooks/useReveal';

export function Contact() {
  const { ref, reveal } = useReveal<HTMLDivElement>();
  const [copied, setCopied] = useState(false);
  const timer = useRef<number>();

  useEffect(() => () => window.clearTimeout(timer.current), []);

  const copy = async () => {
    try {
      await navigator.clipboard.writeText(profile.email);
    } catch {
      const ta = document.createElement('textarea');
      ta.value = profile.email;
      document.body.appendChild(ta);
      ta.select();
      document.execCommand('copy');
      ta.remove();
    }
    setCopied(true);
    window.clearTimeout(timer.current);
    timer.current = window.setTimeout(() => setCopied(false), 1600);
  };

  return (
    <section id="contact" aria-labelledby="contact-title" className="pointer-events-none relative flex min-h-[80svh] flex-col justify-end">
      <div className="container-page section-pad">
        <div ref={ref} className={`${reveal} scrim pointer-events-auto max-w-[720px]`}>
          <p className="eyebrow text-ink-tertiary">04 · Contact</p>
          <div className="mt-6 flex items-center gap-4">
            <img
              src={profile.avatar}
              alt={`Portrait of ${profile.name}`}
              width={56}
              height={56}
              loading="lazy"
              className="h-14 w-14 rounded-full border border-[var(--glass-border-hover)] object-cover"
            />
            <p className="text-ink-secondary">
              {profile.name} · {profile.title}, {profile.team}
            </p>
          </div>
          <h2 id="contact-title" className="display-l mt-8">
            Let's build something on the map.
          </h2>
          <div className="mt-10 flex flex-wrap items-center gap-x-8 gap-y-4">
            <div className="glass glass-strong flex items-center gap-1 rounded-full py-1 pl-5 pr-1">
              <a
                href={`mailto:${profile.email}`}
                className="mono link-underline inline-flex min-h-[44px] min-w-[44px] items-center text-[14px] text-ink-primary"
              >
                {profile.email}
              </a>
              <button type="button" onClick={copy} className="btn-primary ml-3 min-w-[44px] !px-4 text-sm" aria-label="Copy email address">
                {copied ? 'Copied' : 'Copy'}
              </button>
              <span className="sr-only" aria-live="polite">
                {copied ? 'Email address copied' : ''}
              </span>
            </div>
            <a
              className="link-underline inline-flex min-h-[44px] min-w-[44px] items-center justify-center text-ink-primary"
              href={profile.github}
              target="_blank"
              rel="noreferrer"
            >
              GitHub
            </a>
            <a
              className="link-underline inline-flex min-h-[44px] min-w-[44px] items-center justify-center text-ink-primary"
              href={profile.linkedin}
              target="_blank"
              rel="noreferrer"
            >
              LinkedIn
            </a>
          </div>
        </div>
      </div>
    </section>
  );
}

export function Footer({ inert = false }: { inert?: boolean }) {
  const footerRef = useRef<HTMLElement>(null);

  useEffect(() => {
    if (footerRef.current) {
      footerRef.current.inert = inert;
    }
  }, [inert]);

  return (
    <footer ref={footerRef} className="relative border-t border-[var(--line)]">
      <div className="container-page flex flex-col gap-1 py-4 font-mono text-[12px] text-ink-tertiary md:flex-row md:items-center md:justify-between">
        <span>© 2026 {profile.name} · 37.3861° N 122.0839° W · Built with Three.js</span>
        <a href="#hero" className="link-underline inline-flex min-h-[44px] min-w-[44px] items-center self-start md:self-auto">
          Back to top ↑
        </a>
      </div>
    </footer>
  );
}
