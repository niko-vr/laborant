/** Работа XI-5. Показатель преломления стекла. */

export const REFRACTION = {
  n: 1.5,
  aMin: 20,
  aMax: 70,
  aStep: 5,
  tol: 1.5,
  nTol: 0.08,
};

const rad = (deg: number) => (deg * Math.PI) / 180;

export function betaFor(alpha: number, n = REFRACTION.n): number {
  return (Math.asin(Math.sin(rad(alpha)) / n) * 180) / Math.PI;
}

export function indexFrom(alpha: number, beta: number): number | null {
  if (beta <= 0 || beta >= 90) return null;
  return Math.sin(rad(alpha)) / Math.sin(rad(beta));
}

export function indicesAgree(values: number[]): boolean {
  if (values.length < 2) return false;
  return values.every((value) => Math.abs(value - REFRACTION.n) <= REFRACTION.nTol);
}