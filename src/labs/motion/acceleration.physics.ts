/**
 * IX-2. Шарик на наклонном желобе: a = g sin α.
 * Ученик берёт пути 0,60 / 0,90 / 1,20 м и время от пуска до метки.
 */

const fmtRu = (v: number, digits = 2) => v.toFixed(digits).replace('.', ',');

export const INCLINE = {
  g: 9.81,
  /** Угол наклона желоба, градусы. */
  angle: 14,
  /** Пути, которые выбирает ученик, м. */
  distances: [0.6, 0.9, 1.2],
  /** Допуск при сверке показания секундомера, с. */
  timeTolerance: 0.02,
  /** Допуск при сверке ускорения с расчётным, м/с². */
  accelTolerance: 0.25,
};

/** Ускорение шарика на желобе: a = g sin α. */
export function accelerationOf(angleDeg: number = INCLINE.angle): number {
  return INCLINE.g * Math.sin((angleDeg * Math.PI) / 180);
}

/** Время прохождения пути s из состояния покоя. */
export function timeFor(s: number): number {
  return Math.sqrt((2 * s) / accelerationOf());
}

/** Путь шарика к моменту t. */
export function pathAt(t: number): number {
  if (t <= 0) return 0;
  return 0.5 * accelerationOf() * t * t;
}

/** Скорость шарика к моменту t. */
export function speedAt(t: number): number {
  return Math.max(0, accelerationOf() * t);
}

/** Ускорение по измеренным пути и времени: a = 2s / t². */
export function accelFrom(s: number, t: number): number {
  return t > 0 ? (2 * s) / (t * t) : NaN;
}

export function mean(values: number[]): number {
  if (!values.length) return NaN;
  return values.reduce((sum, value) => sum + value, 0) / values.length;
}

export function timeText(value: number): string {
  return fmtRu(value, 2);
}

/** Показание секундомера, с: табло с точностью 0,01 с. */
export function timeShown(s: number): number {
  return Math.round(timeFor(s) * 100) / 100;
}

/** Сверка записанного времени с показанием секундомера. */
export function timeCheck(typed: number, shown: number): { ok: boolean; error?: string } {
  if (!Number.isFinite(typed)) return { ok: false, error: 'Запиши время числом.' };
  if (Math.abs(typed - shown) > INCLINE.timeTolerance + 1e-9) {
    return {
      ok: false,
      error: `На секундомере ${timeText(shown)} с, а записано ${timeText(typed)} с. Спишите показание точно.`,
    };
  }
  return { ok: true };
}

/** Все три опыта сделаны: три разных пути с временем. */
export function allRuns(readings: Array<{ key: string; value: number }>): boolean {
  const distances = new Set(readings.filter((item) => item.key.startsWith('t:')).map((item) => item.key));
  return distances.size >= 3;
}
