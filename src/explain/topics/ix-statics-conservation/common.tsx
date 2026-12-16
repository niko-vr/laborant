import { useRef } from 'react';
import type { PointerEvent, ReactNode } from 'react';
import { fadeIn } from '../../kit';

export const clamp = (v: number, lo: number, hi: number) => Math.min(hi, Math.max(lo, v));

/** Нижний индекс из букв, которых нет в Unicode-подстрочных: F<Sub>A</Sub>. Только внутри <text>. */
export function Sub({ children }: { children: ReactNode }) {
  return (
    <tspan baselineShift="sub" fontSize="72%">
      {children}
    </tspan>
  );
}

/** Непрозрачность элемента, который появляется на шаге `from`: 0 до шага, плавно на шаге, 1 после. */
export function appear(beat: number | null, from: number, t: number) {
  if (beat === null || beat > from) return 1;
  return beat === from ? fadeIn(t) : 0;
}

/** Секунды от начала всей истории: сцены с непрерывным движением не рвутся на границах шагов. */
export function storyTime(beats: { ms: number }[], beat: number | null, t: number) {
  if (beat === null) return t;
  let s = 0;
  for (let i = 0; i < beat; i += 1) s += beats[i].ms / 1000;
  return s + t;
}

/** Координаты указателя в системе SVG-сцены. */
export function svgPoint(e: PointerEvent<SVGElement>) {
  const el = e.currentTarget;
  const svg = el.ownerSVGElement ?? (el as SVGSVGElement);
  const ctm = svg.getScreenCTM();
  if (!ctm) return null;
  const pt = svg.createSVGPoint();
  pt.x = e.clientX;
  pt.y = e.clientY;
  const p = pt.matrixTransform(ctm.inverse());
  return { x: p.x, y: p.y };
}

/** Плавное приближение значений к целевым (экспонента по времени сцены). Скачки параметров между шагами становятся движением. */
export function useSmoothed<T extends Record<string, number>>(target: T, t: number, rate = 4): T {
  const ref = useRef<{ v: T; t: number } | null>(null);
  if (!ref.current) ref.current = { v: { ...target }, t };
  const s = ref.current;
  const dt = t >= s.t ? Math.min(t - s.t, 0.1) : 0;
  s.t = t;
  const k = 1 - Math.exp(-rate * dt);
  for (const key of Object.keys(target) as (keyof T)[]) {
    s.v[key] = (s.v[key] + (target[key] - s.v[key]) * k) as T[keyof T];
  }
  return { ...s.v };
}

/** Затухающая пружина к цели: даёт качание при смене равновесия. */
export function useSpring(target: number, t: number, k = 60, c = 6): number {
  const ref = useRef<{ x: number; v: number; t: number } | null>(null);
  if (!ref.current) ref.current = { x: target, v: 0, t };
  const s = ref.current;
  let dt = t >= s.t ? Math.min(t - s.t, 0.1) : 0;
  s.t = t;
  while (dt > 1e-6) {
    const h = Math.min(dt, 1 / 120);
    s.v += (-k * (s.x - target) - c * s.v) * h;
    s.x += s.v * h;
    dt -= h;
  }
  return s.x;
}

/** Накопленная фаза: растёт со скоростью `rate` (ед./с), которая сама может меняться. */
export function usePhase(rate: number, t: number): number {
  const ref = useRef<{ p: number; t: number } | null>(null);
  if (!ref.current) ref.current = { p: 0, t };
  const s = ref.current;
  const dt = t >= s.t ? Math.min(t - s.t, 0.1) : 0;
  s.t = t;
  s.p += rate * dt;
  return s.p;
}
