import { useEffect } from 'react';
import { sceneStore, type SectionId } from '../lib/store';

const SECTIONS: SectionId[] = ['hero', 'experience', 'work', 'stack', 'contact'];

/** Tracks which page section crosses the middle of the viewport. */
export function useSectionTracking() {
  useEffect(() => {
    const els = SECTIONS.map((id) => document.getElementById(id)).filter((e): e is HTMLElement => !!e);
    const io = new IntersectionObserver(
      (entries) => {
        entries.forEach((e) => {
          if (e.isIntersecting) sceneStore.set({ section: e.target.id as SectionId });
        });
      },
      { rootMargin: '-50% 0px -50% 0px', threshold: 0 },
    );
    els.forEach((el) => io.observe(el));

    // The contact section is short; treat reaching the bottom of the page as "contact".
    const onScroll = () => {
      const atBottom = window.innerHeight + window.scrollY >= document.documentElement.scrollHeight - 4;
      if (atBottom) sceneStore.set({ section: 'contact' });
    };
    window.addEventListener('scroll', onScroll, { passive: true });
    return () => {
      io.disconnect();
      window.removeEventListener('scroll', onScroll);
    };
  }, []);
}
