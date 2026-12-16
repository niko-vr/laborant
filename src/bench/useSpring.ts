import { useEffect, useRef, useState } from 'react';
import { useReducedMotion } from '../motion';

/** Стрелка прибора: пружина с упорами, от которых она отскакивает. */
export function useSpring(target: number, min: number, max: number) {
  const reduced = useReducedMotion();
  const [value, setValue] = useState(target);
  const state = useRef({ x: target, v: 0 });
  const goal = useRef(target);
  goal.current = target;

  useEffect(() => {
    if (reduced) {
      state.current = { x: target, v: 0 };
      setValue(target);
      return;
    }
    let raf = 0;
    let last = performance.now();
    const tick = (now: number) => {
      const dt = Math.min(0.032, (now - last) / 1000);
      last = now;
      const s = state.current;
      const k = 170;
      const c = 11;
      s.v += (k * (goal.current - s.x) - c * s.v) * dt;
      s.x += s.v * dt;
      if (s.x > max) {
        s.x = max;
        s.v = -Math.abs(s.v) * 0.35;
      } else if (s.x < min) {
        s.x = min;
        s.v = Math.abs(s.v) * 0.35;
      }
      setValue(s.x);
      if (Math.abs(s.v) > 0.01 || Math.abs(goal.current - s.x) > 0.01) raf = requestAnimationFrame(tick);
      else raf = 0;
    };
    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
  }, [target, min, max, reduced]);

  return value;
}

export const buzz = (ms: number | number[]) => {
  try {
    navigator.vibrate?.(ms);
  } catch {
    /* вибрация недоступна */
  }
};
