/**
 * VII-2. Брусок лежит не от нуля: левый край на 0,8 см, длина 4,6 см.
 * Отсчёт только правого края даёт 5,4 см. Длина — разность краёв.
 */

export const OFFSET = 0.8;
export const BAR_LENGTH = 4.6;
export const DIVISION = 0.1;
export const TOLERANCE = DIVISION / 2;
export const RULER_CM = 15;

export function maxOffset() {
  return Math.round((RULER_CM - BAR_LENGTH) * 10) / 10;
}

export function barEdges(offset = OFFSET, length = BAR_LENGTH) {
  const left = Math.round(offset * 10) / 10;
  const right = Math.round((left + length) * 10) / 10;
  return { left, right, length };
}

export type LengthCheck = { ok: true; length: number } | { ok: false; error: string };

/** Каждый край — с точностью до половины деления. Длина — разность отсчётов. */
export function checkLength(start: number, end: number, left: number, right: number): LengthCheck {
  const near = (a: number, b: number) => Math.abs(a - b) <= TOLERANCE + 1e-9;
  if (!near(start, left)) {
    return { ok: false, error: `Левый край стоит на ${left.toFixed(1)} см, а не на ${start.toFixed(1)} см.` };
  }
  if (!near(end, right)) {
    return { ok: false, error: `Правый край стоит на ${right.toFixed(1)} см, а не на ${end.toFixed(1)} см.` };
  }
  const length = Math.round((end - start) * 10) / 10;
  if (length <= 0) return { ok: false, error: 'Правый край должен быть правее левого.' };
  return { ok: true, length };
}

export function lengthMm(length: number) {
  return Math.round(length * 10);
}
