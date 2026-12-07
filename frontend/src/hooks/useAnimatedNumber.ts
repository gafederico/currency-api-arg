import { useEffect, useRef, useState } from 'react';
import { prefersMotion } from '../utils';

/**
 * Tweens from the previous value to `target` (ease-out cubic).
 * Instant when the user prefers reduced motion (or matchMedia is unavailable, e.g. tests).
 */
export function useAnimatedNumber(target: number, duration = 650): number {
  const [display, setDisplay] = useState<number | null>(null);
  const currentRef = useRef(target);

  useEffect(() => {
    const from = currentRef.current;
    if (from === target || !prefersMotion()) {
      currentRef.current = target;
      return;
    }

    let raf = 0;
    const start = performance.now();
    const tick = (now: number) => {
      const t = Math.min(1, (now - start) / duration);
      if (t < 1) {
        const eased = 1 - (1 - t) ** 3;
        const next = from + (target - from) * eased;
        currentRef.current = next;
        setDisplay(next);
        raf = requestAnimationFrame(tick);
      } else {
        currentRef.current = target;
        setDisplay(null);
      }
    };
    raf = requestAnimationFrame(tick);
    return () => {
      cancelAnimationFrame(raf);
      setDisplay(null);
    };
  }, [target, duration]);

  return display ?? target;
}
