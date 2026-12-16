/** Высота предмета, см. */
export const HC = 3;

/**
 * Геометрия тонкой линзы. Координаты в см: ось x вдоль главной оптической оси
 * (линза в x = 0, предмет слева в x = −d), ось y вверх.
 * Fs > 0 — собирающая, Fs < 0 — рассеивающая.
 */
export function lensGeom(d: number, Fs: number) {
  const parallel = Math.abs(d - Fs) < 0.02;
  const f = parallel ? Infinity : (d * Fs) / (d - Fs);
  const hi = parallel ? Infinity : (-HC * f) / d;
  const y3 = parallel ? Infinity : (HC * Fs) / (Fs - d);
  return {
    parallel,
    /** Расстояние до изображения со знаком: f > 0 — действительное, f < 0 — мнимое. */
    f,
    /** Высота изображения со знаком (< 0 — перевёрнутое). */
    hi,
    /** Высота, на которой луч «через фокус» падает на линзу. */
    y3,
    gamma: parallel ? Infinity : Math.abs(f) / d,
    real: !parallel && f > 0,
    inverted: !parallel && f > 0,
  };
}

/** Параллельный оси луч после линзы: y(x) = HC − (HC/Fs)·x. */
export const ray1After = (x: number, Fs: number) => HC - (HC / Fs) * x;
/** Луч через оптический центр: y(x) = −(HC/d)·x. */
export const ray2 = (x: number, d: number) => -(HC / d) * x;

export function describeImage(d: number, Fs: number) {
  const g = lensGeom(d, Fs);
  if (g.parallel) return { kind: 'none', text: 'изображения нет: лучи параллельны' };
  const nature = g.real ? 'действительное' : 'мнимое';
  const orient = g.real ? 'перевёрнутое' : 'прямое';
  const size = Math.abs(g.gamma - 1) < 0.03 ? 'равное предмету' : g.gamma > 1 ? 'увеличенное' : 'уменьшенное';
  return { kind: g.real ? 'real' : 'virtual', text: `${nature}, ${orient}, ${size}` };
}

export function regionLabel(d: number, Fs: number) {
  if (Fs < 0) return 'рассеивающая';
  const eps = 0.03;
  if (Math.abs(d - Fs) < eps) return 'd = F';
  if (Math.abs(d - 2 * Fs) < eps) return 'd = 2F';
  if (d > 2 * Fs) return 'd > 2F';
  if (d > Fs) return 'F < d < 2F';
  return 'd < F';
}
