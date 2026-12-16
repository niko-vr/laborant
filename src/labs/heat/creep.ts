import { useEffect, useRef, useState } from 'react';

/** Постоянная времени реального теплового процесса, с. */
export const TAU = 14;
/** Во сколько раз быстрее идёт опыт. Подпись на столе — «×SPEED». */
export const SPEED = 20;

/**
 * Столбик ползёт к равновесию: за реальное время τ температура прошла бы
 * ту же дугу, что здесь за τ/speed. Цикл гаснет, когда значение дошло.
 */
export function useCreep(target: number, tauReal = TAU, speed = SPEED) {
  const [value, setValue] = useState(target);
  const box = useRef({ x: target });
  const goal = useRef(target);
  goal.current = target;

  useEffect(() => {
    let raf = 0;
    let last = performance.now();
    const tick = (now: number) => {
      const dt = Math.min(0.05, (now - last) / 1000);
      last = now;
      const k = speed / Math.max(0.25, tauReal);
      const g = goal.current;
      const next = g + (box.current.x - g) * Math.exp(-k * dt);
      box.current.x = Math.abs(g - next) < 0.03 ? g : next;
      const x = box.current.x;
      setValue((prev) => (Math.abs(prev - x) < 0.012 ? prev : x));
      if (box.current.x !== g) raf = requestAnimationFrame(tick);
    };
    if (Math.abs(box.current.x - target) >= 0.03) raf = requestAnimationFrame(tick);
    else {
      box.current.x = target;
      setValue((prev) => (prev === target ? prev : target));
    }
    return () => cancelAnimationFrame(raf);
  }, [target, tauReal, speed]);

  return value;
}

export const near = (value: number, target: number, eps = 0.3) => Math.abs(value - target) <= eps;
