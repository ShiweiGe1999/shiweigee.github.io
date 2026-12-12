import { useEffect, useRef, useState } from 'react';

/**
 * Reveal-once on scroll (opacity + 12px rise). Visibility lives in React state so
 * re-renders that change an element's className never drop the revealed state.
 * Returns the ref and the class string to merge into className.
 */
export function useReveal<T extends HTMLElement>() {
  const ref = useRef<T>(null);
  const [visible, setVisible] = useState(false);

  useEffect(() => {
    const el = ref.current;
    if (!el || visible) return;
    if (!('IntersectionObserver' in window)) {
      setVisible(true);
      return;
    }
    const io = new IntersectionObserver(
      (entries) => {
        if (entries.some((e) => e.isIntersecting)) {
          setVisible(true);
          io.disconnect();
        }
      },
      { rootMargin: '0px 0px -8% 0px', threshold: 0.05 },
    );
    io.observe(el);
    return () => io.disconnect();
  }, [visible]);

  return { ref, reveal: visible ? 'reveal is-visible' : 'reveal' };
}
