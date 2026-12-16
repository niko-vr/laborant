/**
 * IX-12. Шарик скатывается с наклонной плоскости длиной 0,60 м.
 * v = 2L/t у нижнего края, Eп = mgh переходит в Eк = mv²/2.
 */

const fmtRu = (v: number, digits = 2) => v.toFixed(digits).replace('.', ',');

export const G = 9.81;
export const BALL_MASS = 0.05;
export const INCLINE_LENGTH = 0.6;
export const HEIGHTS = [0.1, 0.2, 0.3];

export function heightOf(params: Record<string, number>): number {
  return HEIGHTS[Math.round(params.h ?? 1)] ?? HEIGHTS[1];
}

/** Скорость у нижнего края по времени всего спуска, м/с: v = 2L/t. */
export function speedFromDescent(length: number, time: number): number | null {
  if (!(time > 0)) return null;
  return (2 * length) / time;
}

/** Время спуска с высоты h при длине плоскости L, с. */
export function descentTime(length: number, height: number): number | null {
  if (!(length > 0) || !(height > 0)) return null;
  const a = (G * height) / length;
  return Math.sqrt((2 * length) / a);
}

/** Скорость у нижнего края по высоте, м/с: v = √(2gh). */
export function speedAtBottom(height: number): number {
  return Math.sqrt(2 * G * height);
}

/** Потенциальная энергия, Дж. */
export function potential(mass: number, height: number): number {
  return mass * G * height;
}

/** Кинетическая энергия, Дж. */
export function kinetic(mass: number, speed: number): number {
  return (mass * speed * speed) / 2;
}

export function jText(value: number): string {
  return `${fmtRu(value, 3)} Дж`;
}

/** Время спуска на табло секундомера, с. */
export function timeShown(height: number): number {
  return Math.round((descentTime(INCLINE_LENGTH, height) ?? 0) * 100) / 100;
}
