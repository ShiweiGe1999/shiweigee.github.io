import { useEffect, useLayoutEffect, useRef, useState } from 'react';
import { profile } from '../data/resume';
import { persistCleanRead } from '../lib/tier';
import { sceneStore, useScene, type SectionId } from '../lib/store';

const NAV: { id: SectionId; label: string }[] = [
  { id: 'experience', label: 'Experience' },
  { id: 'work', label: 'Work' },
  { id: 'stack', label: 'Stack' },
  { id: 'contact', label: 'Contact' },
];

interface HeaderProps {
  menuOpen: boolean;
  onMenuOpenChange: (open: boolean) => void;
}

export function Header({ menuOpen: open, onMenuOpenChange: setOpen }: HeaderProps) {
  const section = useScene((s) => s.section);
  const clean = useScene((s) => s.cleanRead);
  const cleanButton = useRef<HTMLButtonElement>(null);
  const toggleClean = () => {
    const next = !sceneStore.get().cleanRead;
    sceneStore.set({ cleanRead: next });
    persistCleanRead(next);
  };
  const [scrolled, setScrolled] = useState(false);
  const navRef = useRef<HTMLDivElement>(null);
  const [bar, setBar] = useState<{ left: number; width: number } | null>(null);
  const menuButton = useRef<HTMLButtonElement>(null);
  const brandLink = useRef<HTMLAnchorElement>(null);
  const dialogRef = useRef<HTMLDivElement>(null);
  const firstMenuLink = useRef<HTMLAnchorElement>(null);
  const wasOpen = useRef(false);

  useEffect(() => {
    const onScroll = () => setScrolled(window.scrollY > 40);
    onScroll();
    window.addEventListener('scroll', onScroll, { passive: true });
    return () => window.removeEventListener('scroll', onScroll);
  }, []);

  useEffect(() => {
    const mq = window.matchMedia('(min-width: 768px)');
    const onChange = (e: MediaQueryListEvent) => {
      if (e.matches) setOpen(false);
    };
    mq.addEventListener('change', onChange);
    return () => mq.removeEventListener('change', onChange);
  }, [setOpen]);

  useLayoutEffect(() => {
    const measure = () => {
      const el = navRef.current?.querySelector<HTMLElement>(`[data-nav="${section}"]`);
      setBar(el ? { left: el.offsetLeft, width: el.offsetWidth } : null);
    };
    measure();
    window.addEventListener('resize', measure);
    document.fonts?.ready.then(measure).catch(() => undefined);
    return () => window.removeEventListener('resize', measure);
  }, [section]);

  useEffect(() => {
    if (brandLink.current) {
      brandLink.current.inert = open;
    }
    if (cleanButton.current) cleanButton.current.inert = open;

    if (open) {
      wasOpen.current = true;
      firstMenuLink.current?.focus();
    } else if (wasOpen.current) {
      wasOpen.current = false;
      menuButton.current?.focus({ preventScroll: true });
    }
  }, [open]);

  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.preventDefault();
        setOpen(false);
        return;
      }
      if (e.key === 'Tab') {
        const dialogLinks = dialogRef.current
          ? Array.from(dialogRef.current.querySelectorAll<HTMLElement>('a[href], button:not([disabled]), [tabindex]:not([tabindex="-1"])'))
          : [];
        const focusables = [menuButton.current, ...dialogLinks].filter((el): el is HTMLElement => el !== null);
        if (focusables.length === 0) return;
        const first = focusables[0];
        const last = focusables[focusables.length - 1];
        const active = document.activeElement as HTMLElement | null;
        if (!active || !focusables.includes(active)) {
          e.preventDefault();
          (firstMenuLink.current ?? first).focus();
        } else if (!e.shiftKey && active === last) {
          e.preventDefault();
          first.focus();
        } else if (e.shiftKey && active === first) {
          e.preventDefault();
          last.focus();
        }
      }
    };
    document.body.style.overflow = 'hidden';
    window.addEventListener('keydown', onKey);
    return () => {
      document.body.style.overflow = '';
      window.removeEventListener('keydown', onKey);
    };
  }, [open, setOpen]);

  return (
    <header
      className={`fixed inset-x-0 top-0 z-40 h-16 transition-colors duration-300 ${
        scrolled || open ? 'border-b border-[var(--line)] bg-[var(--glass-fill-strong)] backdrop-blur-xl' : 'border-b border-transparent'
      }`}
    >
      <div className="container-page flex h-16 items-center justify-between">
        <a
          ref={brandLink}
          href="#hero"
          className="inline-flex min-h-[44px] min-w-[44px] items-center font-display text-[17px] font-semibold tracking-[-0.01em] text-ink-primary"
        >
          {profile.name}
        </a>

        <nav aria-label="Primary" className="ml-auto hidden items-center gap-6 md:flex">
          <div ref={navRef} className="relative flex items-center gap-3">
            {NAV.map((n) => (
              <a
                key={n.id}
                href={`#${n.id}`}
                data-nav={n.id}
                aria-current={section === n.id ? 'location' : undefined}
                className={`inline-flex min-h-[44px] min-w-[44px] items-center justify-center px-2 text-sm font-medium transition-colors duration-150 ${
                  section === n.id ? 'text-ink-primary' : 'text-ink-secondary hover:text-ink-primary'
                }`}
              >
                {n.label}
              </a>
            ))}
            <span
              aria-hidden="true"
              className="absolute bottom-1 h-0.5 rounded-full bg-accent transition-all duration-[240ms] ease-standard"
              style={{ left: bar?.left ?? 0, width: bar?.width ?? 0, opacity: bar ? 1 : 0 }}
            />
          </div>
          <a href={profile.linkedin} target="_blank" rel="noreferrer" className="btn-outline">
            LinkedIn
          </a>
        </nav>

        <div className="flex items-center gap-2 md:ml-4">
        <button
          ref={cleanButton}
          type="button"
          aria-pressed={clean}
          aria-label="Clean Read"
          title={clean ? 'Back to the 3D islands' : 'Clean Read: plain one-column résumé, 3D off'}
          onClick={toggleClean}
          className={`clean-toggle ${clean ? 'is-on' : ''}`}
        >
          <svg aria-hidden="true" viewBox="0 0 20 20" className="h-[18px] w-[18px] md:hidden" fill="none" stroke="currentColor" strokeWidth="1.5">
            <path d="M4 4.5h12M4 8.5h12M4 12.5h8M4 16.5h10" strokeLinecap="round" />
          </svg>
          <span className="hidden md:inline">Clean Read</span>
        </button>

        <button
          ref={menuButton}
          type="button"
          className="-mr-2 flex h-11 w-11 items-center justify-center md:hidden"
          aria-expanded={open}
          aria-controls="mobile-menu"
          aria-label={open ? 'Close menu' : 'Open menu'}
          onClick={() => setOpen(!open)}
        >
          <span className="relative block h-3 w-6">
            <span className={`absolute left-0 h-px w-6 bg-ink-primary transition-transform duration-300 ${open ? 'top-1.5 rotate-45' : 'top-0'}`} />
            <span className={`absolute left-0 h-px w-6 bg-ink-primary transition-transform duration-300 ${open ? 'top-1.5 -rotate-45' : 'top-3'}`} />
          </span>
        </button>
        </div>
      </div>

      {open && (
        <div
          ref={dialogRef}
          id="mobile-menu"
          role="dialog"
          aria-modal="true"
          aria-label="Mobile navigation"
          className="fixed inset-x-0 bottom-0 top-16 z-40 bg-void/95 backdrop-blur-xl md:hidden"
        >
          <nav aria-label="Mobile" className="container-page flex flex-col gap-2 pt-10">
            {NAV.map((n, i) => (
              <a
                key={n.id}
                ref={i === 0 ? firstMenuLink : undefined}
                href={`#${n.id}`}
                aria-current={section === n.id ? 'location' : undefined}
                onClick={() => setOpen(false)}
                className="flex min-h-[56px] items-center justify-between border-b border-[var(--line)] font-display text-3xl font-semibold tracking-[-0.02em]"
              >
                {n.label}
                <span className="mono text-ink-tertiary">0{i + 1}</span>
              </a>
            ))}
            <a
              href={profile.linkedin}
              target="_blank"
              rel="noreferrer"
              className="link-underline mt-6 inline-flex min-h-[44px] min-w-[44px] items-center self-start text-accent"
            >
              LinkedIn ↗
            </a>
          </nav>
        </div>
      )}
    </header>
  );
}
