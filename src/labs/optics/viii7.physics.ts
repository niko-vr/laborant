/** Работа VIII-7. Фокусное расстояние и оптическая сила тонкой линзы. */

export const LENS_VIII = {
  f: 10,
  dMin: 20,
  dMax: 60,
  screenMin: 5,
  screenMax: 60,
  railMax: 100,
};

export function imageDistance(d: number, f = LENS_VIII.f): number {
  if (Math.abs(d - f) < 1e-6) return Number.POSITIVE_INFINITY;
  return (d * f) / (d - f);
}

export function focalFrom(d: number, screen: number): number {
  if (d + screen <= 0) return 0;
  return (d * screen) / (d + screen);
}

export function powerDioptre(fCm: number): number {
  return fCm > 0 ? 100 / fCm : 0;
}

export function blurCm(d: number, screen: number): number {
  return Math.abs(screen - imageDistance(d));
}

export function sharp(d: number, screen: number): boolean {
  return blurCm(d, screen) <= 0.5;
}

export function spotRadius(d: number, screen: number): number {
  return Math.min(14, 0.6 + blurCm(d, screen) * 1.1);
}