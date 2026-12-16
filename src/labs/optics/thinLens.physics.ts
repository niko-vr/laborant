/** Работа XI-6. Изучение тонкой собирающей линзы. */

export const THIN_LENS = {
  f: 15,
  dMin: 20,
  dMax: 45,
  tol: 1,
  imageMax: 80,
};

export function imageFor(d: number, f = THIN_LENS.f): number {
  return (f * d) / (d - f);
}

export function focalFrom(d: number, image: number): number | null {
  if (d <= 0 || image <= 0 || d + image === 0) return null;
  return (d * image) / (d + image);
}

export function powerFrom(f: number): number {
  return 100 / f;
}

export function blurCm(d: number, screen: number): number {
  return Math.abs(screen - imageFor(d));
}

export function sharp(d: number, screen: number): boolean {
  return blurCm(d, screen) <= THIN_LENS.tol;
}

export function spotRadius(d: number, screen: number): number {
  return Math.min(16, 0.5 + blurCm(d, screen) * 0.85);
}

export function focalsAgree(values: number[]): boolean {
  if (values.length < 2) return false;
  return values.every((value) => Math.abs(value - THIN_LENS.f) <= 0.5);
}