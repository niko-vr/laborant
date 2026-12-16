import type { Pt } from '../../input/drag';

/** Округление до знака, без хвоста 0,30000000004. */
export const roundTo = (v: number, digits = 2) => {
  const p = 10 ** digits;
  return Math.round((v + Number.EPSILON) * p) / p;
};

export const ru = (v: number, digits = 2) => roundTo(v, digits).toFixed(digits).replace('.', ',');

/** Ближайшая точка отрезка AB и доля пути 0…1. */
export function projectSegment(p: Pt, a: Pt, b: Pt) {
  const dx = b.x - a.x;
  const dy = b.y - a.y;
  const L2 = dx * dx + dy * dy || 1;
  const t = Math.max(0, Math.min(1, ((p.x - a.x) * dx + (p.y - a.y) * dy) / L2));
  return { t, x: a.x + dx * t, y: a.y + dy * t };
}

export const along = (a: Pt, b: Pt, t: number): Pt => ({ x: a.x + (b.x - a.x) * t, y: a.y + (b.y - a.y) * t });
