/**
 * IX-3. Груз на нити: период T = 2π√(r/g), десять оборотов.
 * Центростремительное ускорение в этой установке равно g.
 */

const fmtRu = (v: number, digits = 2) => v.toFixed(digits).replace('.', ',');

export const CIRCULAR = {
  g: 9.81,
  rMin: 0.2,
  rMax: 0.6,
  rStep: 0.05,
  /** Оборотов в одном опыте. */
  turns: 10,
  /** Допуск при сверке времени, с. */
  timeTolerance: 0.05,
  /** Допуск при сверке радиуса, м. */
  radiusTolerance: 0.01,
};

/** Период обращения при ускорении, равном g: T = 2π√(r/g). */
export function periodFor(r: number): number {
  return 2 * Math.PI * Math.sqrt(r / CIRCULAR.g);
}

/** Скорость груза: v = 2πr / T = √(gr). */
export function speedFor(r: number): number {
  return Math.sqrt(CIRCULAR.g * r);
}

/** Время десяти оборотов. */
export function tenTurnsFor(r: number): number {
  return CIRCULAR.turns * periodFor(r);
}

/** Период по измеренному времени десяти оборотов. */
export function periodFrom(t: number): number {
  return t / CIRCULAR.turns;
}

/** Скорость по радиусу и периоду. */
export function speedFrom(r: number, T: number): number {
  return T > 0 ? (2 * Math.PI * r) / T : NaN;
}

/** Центростремительное ускорение по радиусу и периоду. */
export function accelFrom(r: number, T: number): number {
  return T > 0 ? (4 * Math.PI * Math.PI * r) / (T * T) : NaN;
}

/** Сколько оборотов успел сделать груз к моменту t. */
export function turnsAt(t: number, r: number): number {
  return t / periodFor(r);
}

export function timeText(value: number): string {
  return fmtRu(value, 2);
}

export function radiusText(value: number): string {
  return fmtRu(value, 2);
}

/** Время десяти оборотов, как на табло, с. */
export function tenShown(r: number): number {
  return Math.round(tenTurnsFor(r) * 100) / 100;
}

/** Сверка записанного времени с показанием секундомера. */
export function timeCheck(typed: number, shown: number): { ok: boolean; error?: string } {
  if (!Number.isFinite(typed)) return { ok: false, error: 'Запиши время числом.' };
  if (Math.abs(typed - shown) > CIRCULAR.timeTolerance + 1e-9) {
    return {
      ok: false,
      error: `На секундомере ${timeText(shown)} с, а записано ${timeText(typed)} с. Спишите показание точно.`,
    };
  }
  return { ok: true };
}

/** Сверка радиуса с положением груза. */
export function radiusCheck(typed: number, shown: number): { ok: boolean; error?: string } {
  if (!Number.isFinite(typed)) return { ok: false, error: 'Запиши радиус числом.' };
  if (Math.abs(typed - shown) > CIRCULAR.radiusTolerance + 1e-9) {
    return {
      ok: false,
      error: `Ползунок стоит на ${radiusText(shown)} м, а записано ${radiusText(typed)} м.`,
    };
  }
  return { ok: true };
}
