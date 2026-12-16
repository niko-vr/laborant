/**
 * IX-6. Шарик слетает со стола горизонтально.
 * t = √(2h/g), s = v0 t. Скорость схода с желоба у установки постоянная.
 */

const fmtRu = (v: number, digits = 2) => v.toFixed(digits).replace('.', ',');

export const THROW = {
  g: 9.81,
  /** Высоты стола, м. */
  heights: [0.6, 0.8, 1.0],
  /** Скорость схода с желоба, м/с. На столе числом не подписана — её находят. */
  v0: 3,
  vMin: 2.0,
  vMax: 3.5,
  vStep: 0.1,
  /** Допуск при сверке высоты, м. */
  heightTolerance: 0.01,
  /** Допуск при сверке дальности, м. */
  rangeTolerance: 0.02,
  /** Насколько лента от дальнего края стола длиннее, м. */
  lip: 0.15,
};

/** Время полёта с высоты h: t = √(2h/g). */
export function flightTime(h: number): number {
  return Math.sqrt((2 * h) / THROW.g);
}

/** Дальность полёта: s = v0 t. */
export function rangeOf(h: number, v0: number = THROW.v0): number {
  return v0 * flightTime(h);
}

/** Скорость по высоте и дальности: v0 = s / t. */
export function speedFrom(h: number, s: number): number {
  const t = flightTime(h);
  return t > 0 ? s / t : NaN;
}

/** Высота точки траектории в момент t. */
export function heightAt(h: number, t: number): number {
  return h - 0.5 * THROW.g * t * t;
}

/** Дальность, которую покажет лента: от точки под краем или от дальнего края. */
export function tapeReading(h: number, v0: number, origin: number): number {
  return rangeOf(h, v0) + (origin > 0.5 ? THROW.lip : 0);
}

export function timeText(value: number): string {
  return fmtRu(value, 2);
}

export function rangeText(value: number): string {
  return fmtRu(value, 2);
}

export function heightText(value: number): string {
  return fmtRu(value, 2);
}

/** Дальность на ленте, м, с точностью до сантиметра. */
export function rangeShown(h: number): number {
  return Math.round(rangeOf(h) * 100) / 100;
}

/** Сверка высоты с положением стола. */
export function heightCheck(typed: number, shown: number): { ok: boolean; error?: string } {
  if (!Number.isFinite(typed)) return { ok: false, error: 'Запиши высоту числом.' };
  if (Math.abs(typed - shown) > THROW.heightTolerance + 1e-9) {
    return {
      ok: false,
      error: `Линейка показывает ${heightText(shown)} м, а записано ${heightText(typed)} м.`,
    };
  }
  return { ok: true };
}

/** Сверка дальности с показанием ленты. */
export function rangeCheck(typed: number, shown: number): { ok: boolean; error?: string } {
  if (!Number.isFinite(typed)) return { ok: false, error: 'Запиши дальность числом.' };
  if (Math.abs(typed - shown) > THROW.rangeTolerance + 1e-9) {
    return {
      ok: false,
      error: `Лента показывает ${rangeText(shown)} м, а записано ${rangeText(typed)} м.`,
    };
  }
  return { ok: true };
}
