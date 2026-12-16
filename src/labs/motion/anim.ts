import { useEffect, useRef, useState } from 'react';

/**
 * Кадр за кадром, пока `running`. Время — секунды от пуска, без setInterval.
 * Цикл гаснет в cleanup, когда пуск выключают.
 */
export function useRun(running: boolean, onFrame: (t: number) => void) {
  const fn = useRef(onFrame);
  fn.current = onFrame;
  useEffect(() => {
    if (!running) return;
    let raf = 0;
    const t0 = performance.now();
    const loop = (now: number) => {
      fn.current((now - t0) / 1000);
      raf = requestAnimationFrame(loop);
    };
    raf = requestAnimationFrame(loop);
    return () => cancelAnimationFrame(raf);
  }, [running]);
}

/** Короткое затухающее дрожание: −1…1, ноль в покое. `hit` увеличивают в момент удара. */
export function useShake(hit: number) {
  const [amp, setAmp] = useState(0);
  useEffect(() => {
    if (!hit) return;
    let raf = 0;
    const t0 = performance.now();
    const loop = (now: number) => {
      const t = (now - t0) / 1000;
      if (t > 0.36) {
        setAmp(0);
        return;
      }
      setAmp(Math.exp(-16 * t) * Math.sin(68 * t));
      raf = requestAnimationFrame(loop);
    };
    raf = requestAnimationFrame(loop);
    return () => cancelAnimationFrame(raf);
  }, [hit]);
  return amp;
}
