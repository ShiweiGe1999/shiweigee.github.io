import { Suspense, lazy, useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Contact, Footer } from './components/Contact';
import { CoordReadout } from './components/CoordReadout';
import { Experience } from './components/Experience';
import { Header } from './components/Header';
import { Hero } from './components/Hero';
import { Stack } from './components/Stack';
import { StationSwitcher } from './components/StationSwitcher';
import { WebGLErrorBoundary } from './components/WebGLErrorBoundary';
import { Work } from './components/Work';
import { islandOf, islands } from './data/islands';
import { useSectionTracking } from './hooks/useSectionTracking';
import { cameraStation, sceneStore, useScene } from './lib/store';
import { detectTier, initialCleanRead, prefersReducedMotion } from './lib/tier';

// The 3D bundle (Three.js) loads after first paint so hero text paints first.
const WorldCanvas = lazy(() => import('./components/WorldCanvas'));

// Decide the render tier and reading mode once, before the first paint of the app.
sceneStore.set({ tier: detectTier(), cleanRead: initialCleanRead() });

function WorldLayer() {
  const tier = useScene((s) => s.tier);
  const clean = useScene((s) => s.cleanRead);
  const section = useScene((s) => s.section);
  const [ready, setReady] = useState(false);
  const [reduced, setReduced] = useState(prefersReducedMotion);
  const introPlayed = useRef(false);
  const fallback = useCallback(() => sceneStore.set({ tier: 'C' }), []);

  useEffect(() => {
    const id = window.setTimeout(() => setReady(true), 120);
    const mq = window.matchMedia('(prefers-reduced-motion: reduce)');
    const onChange = () => setReduced(mq.matches);
    mq.addEventListener('change', onChange);
    return () => {
      window.clearTimeout(id);
      mq.removeEventListener('change', onChange);
    };
  }, []);

  const mounted = tier !== 'C' && !clean && ready;
  // Only the very first mount plays the opening flight; returning from Clean Read cuts straight in.
  // eslint-disable-next-line react-hooks/exhaustive-deps
  const intro = useMemo(() => !introPlayed.current, [mounted]);
  useEffect(() => {
    if (mounted) introPlayed.current = true;
  }, [mounted]);

  if (!mounted) return null;
  const dimmed = section === 'work' || section === 'stack';

  return (
    <div aria-hidden="true" className="world-layer fixed inset-0 z-0 transition-opacity duration-700 ease-standard" style={{ opacity: dimmed ? 0.25 : 1 }}>
      <WebGLErrorBoundary onError={fallback}>
        <Suspense fallback={null}>
          <WorldCanvas key={`${tier}-${reduced}`} tier={tier} reduced={reduced} intro={intro} onFallback={fallback} />
        </Suspense>
      </WebGLErrorBoundary>
    </div>
  );
}

/** Spec §2.1: --accent follows the current island; Clean Read flips the page into a plain résumé. */
function useThemeSync() {
  const station = useScene(cameraStation);
  const clean = useScene((s) => s.cleanRead);
  useEffect(() => {
    const id = islandOf(station);
    const root = document.documentElement;
    root.style.setProperty('--accent', islands[id].accent);
    root.dataset.island = id;
  }, [station]);
  useEffect(() => {
    document.documentElement.classList.toggle('clean-read', clean);
  }, [clean]);
}

export default function App() {
  useSectionTracking();
  useThemeSync();
  const [menuOpen, setMenuOpen] = useState(false);
  const skipLinkRef = useRef<HTMLAnchorElement>(null);
  const mainRef = useRef<HTMLElement>(null);
  const switcherRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (skipLinkRef.current) skipLinkRef.current.inert = menuOpen;
    if (mainRef.current) mainRef.current.inert = menuOpen;
    if (switcherRef.current) switcherRef.current.inert = menuOpen;
  }, [menuOpen]);

  return (
    <>
      <a ref={skipLinkRef} href="#main" className="skip-link">
        Skip to content
      </a>
      <WorldLayer />
      <div className="accent-wash" aria-hidden="true" />
      <Header menuOpen={menuOpen} onMenuOpenChange={setMenuOpen} />
      <main ref={mainRef} id="main" className="pointer-events-none relative z-10">
        <Hero />
        <Experience />
        <Work />
        <Stack />
        <Contact />
      </main>
      <div className="relative z-10">
        <Footer inert={menuOpen} />
      </div>
      <div ref={switcherRef}>
        <StationSwitcher />
      </div>
      <CoordReadout />
    </>
  );
}
