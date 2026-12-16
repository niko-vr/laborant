/** Работа XI-4. Длина световой волны, дифракционная решётка. */

export const WAVELENGTH = {
  lambda: 650e-9,
  d: 1e-5,
  lMin: 0.5,
  lMax: 2,
  lStep: 0.1,
  orders: [1, 2] as const,
  tol: 0.002,
  lambdaTol: 25e-9,
};

export function xAt(order: number, length: number, lambda = WAVELENGTH.lambda): number {
  return (order * lambda * length) / WAVELENGTH.d;
}

export function lambdaFrom(order: number, length: number, x: number): number | null {
  if (order <= 0 || length <= 0) return null;
  return (WAVELENGTH.d * x) / (order * length);
}

export function lambdaNm(order: number, length: number, xCm: number): number | null {
  const v = lambdaFrom(order, length, xCm / 100);
  return v !== null ? v * 1e9 : null;
}

export function lambdasAgree(values: number[]): boolean {
  if (values.length < 2) return false;
  return values.every((value) => Math.abs(value - WAVELENGTH.lambda) <= WAVELENGTH.lambdaTol);
}