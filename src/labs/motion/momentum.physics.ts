/**
 * IX-11. Шарик наезжает на покоящийся и сцепляется с ним.
 * Участок 0,50 м до удара и 0,50 м после. p₁ = m₁v₁ = (m₁ + m₂)v.
 */

const fmtRu = (v: number, digits = 2) => v.toFixed(digits).replace('.', ',');

export const SEGMENT = 0.5;
/** Скорость первого шарика на участке до удара, м/с. Задаёт жёлоб. */
export const V1 = 0.5;
export const CART_MASSES = [0.1, 0.15, 0.2];

/** Скорость двух сцепившихся шариков после удара, м/с. */
export function afterSpeed(m1: number, m2: number, v1: number): number {
  return (m1 * v1) / (m1 + m2);
}

/** Импульс тела, кг·м/с. */
export function momentum(mass: number, speed: number): number {
  return mass * speed;
}

/** Скорость по длине участка и времени, м/с. */
export function speedFromTime(distance: number, time: number): number | null {
  if (!(time > 0)) return null;
  return distance / time;
}

/** Время прохождения участка, с. */
export function timeFor(distance: number, speed: number): number | null {
  if (!(speed > 0)) return null;
  return distance / speed;
}

export function massOf(params: Record<string, number>, key: 'm1' | 'm2'): number {
  return CART_MASSES[Math.round(params[key] ?? 0)] ?? CART_MASSES[0];
}

/** Длина участка, которую ученик взял для расчёта: 0,50 или 0,65 м. */
export function tapeLength(params: Record<string, number>): number {
  return Math.round(params.tape ?? 0) === 1 ? 0.65 : SEGMENT;
}

export function pText(value: number): string {
  return `${fmtRu(value, 3)} кг·м/с`;
}

export function vText(value: number): string {
  return `${fmtRu(value, 2)} м/с`;
}

/** Времена участков до и после удара, как на секундомере. */
export function timesShown(m1: number, m2: number): { t1: number; t2: number } {
  const t1 = timeFor(SEGMENT, V1) ?? 0;
  const t2 = timeFor(SEGMENT, afterSpeed(m1, m2, V1)) ?? 0;
  return { t1: Math.round(t1 * 100) / 100, t2: Math.round(t2 * 100) / 100 };
}
