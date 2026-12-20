import { useCallback, useEffect, useRef } from 'react';
import { useThree } from '@react-three/fiber';
import { useQuality } from './quality';

/**
 * Drop-in for `invalidate()` in continuous animation loops: asks for the next
 * frame straight away, or later if the quality tier caps animation frame rate
 * (e.g. 30 fps on Low), so weak GPUs aren't pushed to the display's full rate.
 * One-off redraws (a pose change, a selection) can keep using `invalidate()`.
 */
export function useAnimationFrame() {
  const invalidate = useThree((s) => s.invalidate);
  const cap = useRef(0);
  cap.current = useQuality().frameCap;
  const last = useRef(0);
  const pending = useRef<ReturnType<typeof setTimeout> | null>(null);

  useEffect(
    () => () => {
      if (pending.current) clearTimeout(pending.current);
    },
    [],
  );

  return useCallback(() => {
    if (!cap.current) return invalidate();
    const now = performance.now();
    const wait = 1000 / cap.current - (now - last.current);
    if (wait <= 0) {
      last.current = now;
      invalidate();
    } else if (pending.current === null) {
      pending.current = setTimeout(() => {
        pending.current = null;
        last.current = performance.now();
        invalidate();
      }, wait);
    }
  }, [invalidate]);
}
