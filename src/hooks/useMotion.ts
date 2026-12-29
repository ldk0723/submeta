import {
  useEffect,
  useLayoutEffect,
  useRef,
  useState,
  type RefObject,
} from 'react';

const useIsomorphicLayoutEffect =
  typeof window !== 'undefined' ? useLayoutEffect : useEffect;

export function usePrefersReducedMotion(): boolean {
  const [reduced, setReduced] = useState(false);

  useEffect(() => {
    if (typeof window === 'undefined' || !window.matchMedia) return;
    const mq = window.matchMedia('(prefers-reduced-motion: reduce)');
    const sync = () => setReduced(mq.matches);
    sync();
    mq.addEventListener('change', sync);
    return () => mq.removeEventListener('change', sync);
  }, []);

  return reduced;
}

export function useAnimatedNumber(target: number, durationMs = 360): number {
  const reduced = usePrefersReducedMotion();
  const [display, setDisplay] = useState(target);
  const currentRef = useRef(target);
  const initializedRef = useRef(false);

  useEffect(() => {
    if (!initializedRef.current) {
      initializedRef.current = true;
      currentRef.current = target;
      setDisplay(target);
      return;
    }

    if (reduced || typeof window === 'undefined' || currentRef.current === target) {
      currentRef.current = target;
      setDisplay(target);
      return;
    }

    const from = currentRef.current;
    const delta = target - from;
    const startTime = performance.now();
    let rafId = 0;

    const tick = (now: number) => {
      const elapsed = now - startTime;
      const t = Math.min(1, elapsed / durationMs);
      const eased = 1 - Math.pow(1 - t, 3);
      const next = t < 1 ? Math.round(from + delta * eased) : target;
      currentRef.current = next;
      setDisplay(next);
      if (t < 1) {
        rafId = window.requestAnimationFrame(tick);
      }
    };

    rafId = window.requestAnimationFrame(tick);
    return () => window.cancelAnimationFrame(rafId);
  }, [target, durationMs, reduced]);

  return display;
}

export function useScrollBottom(thresholdPx = 48): boolean {
  const [atBottom, setAtBottom] = useState(false);

  useEffect(() => {
    if (typeof window === 'undefined') return;
    const check = () => {
      const doc = document.documentElement;
      const scrollable = doc.scrollHeight > window.innerHeight + 8;
      if (!scrollable) {
        setAtBottom(true);
        return;
      }
      setAtBottom(window.scrollY + window.innerHeight >= doc.scrollHeight - thresholdPx);
    };

    check();
    window.addEventListener('scroll', check, { passive: true });
    window.addEventListener('resize', check, { passive: true });
    return () => {
      window.removeEventListener('scroll', check);
      window.removeEventListener('resize', check);
    };
  }, [thresholdPx]);

  return atBottom;
}

export function useSlidingIndicator(
  containerRef: RefObject<HTMLElement | null>,
  activeKey: string,
): { left: number; width: number; ready: boolean } {
  const [indicator, setIndicator] = useState({ left: 0, width: 0, ready: false });

  useIsomorphicLayoutEffect(() => {
    const container = containerRef.current;
    if (!container || typeof window === 'undefined') return;

    const measure = () => {
      const el = container.querySelector<HTMLElement>(
        `[data-tab-key="${CSS.escape ? CSS.escape(activeKey) : activeKey}"]`,
      );
      if (!el) {
        setIndicator((prev) => (prev.ready ? { ...prev, ready: false } : prev));
        return;
      }
      setIndicator({
        left: el.offsetLeft,
        width: el.offsetWidth,
        ready: true,
      });
    };

    measure();
    const ro =
      typeof ResizeObserver !== 'undefined' ? new ResizeObserver(measure) : null;
    ro?.observe(container);
    window.addEventListener('resize', measure);
    return () => {
      ro?.disconnect();
      window.removeEventListener('resize', measure);
    };
  }, [containerRef, activeKey]);

  return indicator;
}

export function useScrollReveal(
  ref: RefObject<HTMLElement | null>,
  rootMargin = '0px 0px -60px 0px',
): boolean {
  const reduced = usePrefersReducedMotion();
  const [revealed, setRevealed] = useState(
    () => typeof window === 'undefined',
  );

  useEffect(() => {
    if (revealed) return;
    if (reduced || typeof window === 'undefined') {
      setRevealed(true);
      return;
    }

    const el = ref.current;
    if (!el) return;

    const rect = el.getBoundingClientRect();
    if (rect.top <= window.innerHeight * 0.96) {
      setRevealed(true);
      return;
    }

    if (typeof IntersectionObserver === 'undefined') {
      setRevealed(true);
      return;
    }

    const observer = new IntersectionObserver(
      (entries) => {
        if (entries.some((e) => e.isIntersecting)) {
          setRevealed(true);
          observer.disconnect();
        }
      },
      { threshold: 0.08, rootMargin },
    );
    observer.observe(el);
    return () => observer.disconnect();
  }, [ref, rootMargin, reduced, revealed]);

  return revealed;
}

export function useActiveSection(sectionIds: readonly string[]): {
  activeId: string;
  isPastGallery: boolean;
} {
  const [state, setState] = useState<{ activeId: string; isPastGallery: boolean }>({
    activeId: sectionIds[0] ?? 'sec-gallery',
    isPastGallery: false,
  });

  useEffect(() => {
    if (typeof window === 'undefined') return;

    const compute = () => {
      const galleryEl = document.getElementById('sec-gallery');
      const threshold = galleryEl ? Math.max(180, galleryEl.offsetHeight - 140) : 360;
      const isPastGallery = window.scrollY > threshold;

      const anchor = window.innerHeight * 0.34;
      let currentId = sectionIds[0] ?? 'sec-gallery';
      let bestDist = Number.POSITIVE_INFINITY;

      for (const id of sectionIds) {
        const el = document.getElementById(id);
        if (!el) continue;
        const rect = el.getBoundingClientRect();
        if (rect.top <= anchor) {
          const dist = anchor - rect.top;
          if (dist < bestDist) {
            bestDist = dist;
            currentId = id;
          }
        }
      }

      if (window.scrollY + window.innerHeight >= document.documentElement.scrollHeight - 24) {
        currentId = sectionIds[sectionIds.length - 1] ?? currentId;
      }

      setState((prev) =>
        prev.activeId === currentId && prev.isPastGallery === isPastGallery
          ? prev
          : { activeId: currentId, isPastGallery },
      );
    };

    compute();
    window.addEventListener('scroll', compute, { passive: true });
    window.addEventListener('resize', compute, { passive: true });
    return () => {
      window.removeEventListener('scroll', compute);
      window.removeEventListener('resize', compute);
    };
  }, [sectionIds]);

  return state;
}
