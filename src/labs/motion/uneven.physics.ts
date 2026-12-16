/**
 * VII-4. Шарик скатывается по желобу с постоянным ускорением.
 * a = g (sin α − μ cos α). Три равных отрезка по 0,30 м.
 */

const fmtRu = (v: number, digits = 2) => v.toFixed(digits).replace('.', ',');

export const MOTION = {
  g: 9.81,
  /** Угол желоба, градусы. */
  angle: 4.5,
  /** Коэффициент трения качения по желобу. */
  mu: 0.03,
  /** Длина одного отрезка, м. */
  segment: 0.3,
  segments: 3,
  /** Допуск попадания в метку, м: ширина самой метки. */
  markTolerance: 0.06,
};

/** Ускорение шарика на желобе: g(sin α − μ cos α). */
export function acceleration(angleDeg: number = MOTION.angle, mu: number = MOTION.mu): number {
  const a = (angleDeg * Math.PI) / 180;
  return MOTION.g * (Math.sin(a) - mu * Math.cos(a));
}

/** Путь шарика к моменту t. */
export function pathAt(t: number): number {
  if (t <= 0) return 0;
  return 0.5 * acceleration() * t * t;
}

/** Скорость шарика к моменту t. */
export function speedAt(t: number): number {
  return Math.max(0, acceleration() * t);
}

/** Момент, когда шарик проходит метку s. */
export function timeAt(s: number): number {
  return Math.sqrt((2 * s) / acceleration());
}

export const SEGMENT = MOTION.segment;
export const TOTAL_PATH = SEGMENT * MOTION.segments;

/** Проверка нажатия: где был шарик, когда ученик нажал «Отметка». */
export function markCheck(clickedAt: number, index: number): { ok: true; path: number } | { ok: false; error: string; early: boolean } {
  const mark = SEGMENT * (index + 1);
  const path = pathAt(clickedAt);
  if (Math.abs(path - mark) <= MOTION.markTolerance) return { ok: true, path };
  const early = path < mark;
  const where = fmtRu(path, 2);
  return {
    ok: false,
    early,
    error: early
      ? `Рано: шарик прошёл ${where} м, а метка стоит на ${fmtRu(mark, 1)} м.`
      : `Поздно: шарик уже прошёл ${where} м вместо ${fmtRu(mark, 1)} м — метку проскочили.`,
  };
}

/** Скорости по записанным временам: v_i = S / (t_i − t_{i−1}). */
export function segmentSpeeds(times: number[]): number[] {
  const out: number[] = [];
  let prev = 0;
  for (const t of times) {
    const dt = t - prev;
    out.push(dt > 0 ? SEGMENT / dt : NaN);
    prev = t;
  }
  return out;
}

/** Опыт закончен, когда отмечены все три метки. */
export function allMarks(times: number[]): boolean {
  return times.length === MOTION.segments && times.every((t) => Number.isFinite(t) && t > 0);
}

/** Нарастающие показания секундомера у меток, с, как на табло (0,01 с). */
export function cumulativeShown(): number[] {
  return [1, 2, 3].map((i) => Math.round(timeAt(SEGMENT * i) * 100) / 100);
}

/** Время каждого отрезка — разность соседних показаний. */
export function lapsShown(): number[] {
  const c = cumulativeShown();
  return [c[0], Math.round((c[1] - c[0]) * 100) / 100, Math.round((c[2] - c[1]) * 100) / 100];
}
