import type { PointerEvent, ReactNode } from 'react';

export const mod = (a: number, n: number) => ((a % n) + n) % n;
export const clamp = (v: number, lo: number, hi: number) => Math.max(lo, Math.min(hi, v));
export const easeOut = (x: number) => 1 - (1 - clamp(x, 0, 1)) ** 3;

/** Координаты указателя в системе SVG-сцены. */
export function svgPoint(e: PointerEvent<SVGElement>) {
  const svg = e.currentTarget.ownerSVGElement!;
  const pt = svg.createSVGPoint();
  pt.x = e.clientX;
  pt.y = e.clientY;
  const p = pt.matrixTransform(svg.getScreenCTM()!.inverse());
  return { x: p.x, y: p.y };
}

/** Нижний индекс внутри <text>. */
export function Sub({ children }: { children: ReactNode }) {
  return (
    <tspan fontSize="0.74em" baselineShift="-0.2em">
      {children}
    </tspan>
  );
}

/** Появление элемента на шаге `from`: в «Сам» показан сразу, позже шага — целиком, на шаге — плавно. */
export function appearAt(beat: number | null, t: number, from: number): number {
  if (beat === null || beat > from) return 1;
  if (beat < from) return 0;
  return clamp(t / 0.4, 0, 1);
}
