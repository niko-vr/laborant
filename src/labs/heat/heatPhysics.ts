/**
 * Работы VIII-1 и VIII-2: теплообмен и удельная теплоёмкость.
 * Уравнение одно, неизвестное разное. Числа только здесь.
 */

/** Удельная теплоёмкость воды, Дж/(кг·°C). */
export const C_WATER = 4200;
/** Температура горячей воды в сосуде, °C. */
export const HOT_WATER_T = 80;
/** Температура холодной воды, °C. */
export const COLD_T = 20;
/** Температура кипящей воды, °C. */
export const BOIL_T = 100;
/** Масса металлического цилиндра, кг. */
export const CYLINDER_MASS = 0.05;
/** Объём воды в калориметре, мл. */
export const WATER_ML = 100;
/** Удельная теплоёмкость алюминиевого цилиндра, Дж/(кг·°C). */
export const CYLINDER_C = 900;

export type Substance = { name: string; c: number };

/** Таблица удельных теплоёмкостей для последней строки работы. */
export const SUBSTANCES: Substance[] = [
  { name: 'алюминий', c: 900 },
  { name: 'латунь', c: 380 },
  { name: 'сталь', c: 460 },
  { name: 'свинец', c: 130 },
];

/** 1 мл воды весит 1 г: масса в килограммах. */
export function massOfVolume(ml: number): number {
  return ml / 1000;
}

/** Температура смеси без потерь: m1 t1 + m2 t2 = (m1 + m2) t. */
export function mixTemperature(m1: number, t1: number, m2: number, t2: number): number {
  const total = m1 + m2;
  if (total <= 0) return t1;
  return (m1 * t1 + m2 * t2) / total;
}

/** Теплота, которую холодная вода получила при нагревании до t. */
export function heatToCold(m1: number, t1: number, t: number): number {
  return C_WATER * m1 * (t - t1);
}

/** Теплота, которую горячая вода отдала при остывании до t. */
export function heatFromHot(m2: number, t2: number, t: number): number {
  return C_WATER * m2 * (t2 - t);
}

export type HeatBalance = {
  q1: number;
  q2: number;
  diff: number;
  /** Расхождение меньше 5 % — в пределах ошибки опыта. */
  ok: boolean;
};

export function heatBalance(m1: number, t1: number, m2: number, t2: number, t: number): HeatBalance {
  const q1 = heatToCold(m1, t1, t);
  const q2 = heatFromHot(m2, t2, t);
  const diff = q2 - q1;
  const scale = Math.max(Math.abs(q1), Math.abs(q2), 1);
  return { q1, q2, diff, ok: Math.abs(diff) / scale <= 0.05 };
}

export type HeatCompareParams = {
  v1: number;
  t1: number;
  v2: number;
  t2: number;
  mixed: number;
  stirred: number;
};

/**
 * Что показывает термометр в калориметре. Пока горячую воду не перелили,
 * он показывает температуру холодной. После переливания без перемешивания
 * столбик стоит между температурами: это настоящее, но неверное показание.
 */
export function displayedTemperature(p: HeatCompareParams): number {
  const m1 = massOfVolume(p.v1);
  const m2 = massOfVolume(p.v2);
  const mixed = mixTemperature(m1, p.t1, m2, p.t2);
  if (!p.mixed) return p.t1;
  if (!p.stirred) return p.t1 + 0.3 * (mixed - p.t1);
  return mixed;
}

/** Удельная теплоёмкость металла из нагрева и переноса в воду. */
export function specificHeat(m: number, mw: number, tw: number, t: number, thot: number): number | null {
  const cooled = thot - t;
  if (m <= 0 || mw <= 0 || cooled < 0.5) return null;
  return (C_WATER * mw * (t - tw)) / (m * cooled);
}

/** Конечная температура, если металл с теплоёмкостью c опустили в воду. */
export function finalTemperature(m: number, mw: number, tw: number, c: number, thot: number): number {
  const water = C_WATER * mw;
  const metal = c * m;
  if (water + metal <= 0) return tw;
  return (water * tw + metal * thot) / (water + metal);
}

/** Ближайшее вещество из таблицы: расхождение до 12 %. */
export function substanceOf(c: number): Substance | null {
  let best: Substance | null = null;
  let bestDiff = Infinity;
  for (const item of SUBSTANCES) {
    const diff = Math.abs(item.c - c) / item.c;
    if (diff < bestDiff) {
      bestDiff = diff;
      best = item;
    }
  }
  return best && bestDiff <= 0.12 ? best : null;
}

export type HeatCapacityParams = {
  mw: number;
  tw: number;
  heated: number;
  transferred: number;
  stirred: number;
};

/** Что показывает термометр в калориметре во второй работе. */
export function calorimeterTemperature(p: HeatCapacityParams): number {
  if (!p.transferred) return p.tw;
  const thot = p.heated ? BOIL_T : p.tw;
  const mixed = finalTemperature(CYLINDER_MASS, massOfVolume(p.mw), p.tw, CYLINDER_C, thot);
  if (!p.stirred) return p.tw + 0.3 * (mixed - p.tw);
  return mixed;
}

/** Q по числам тетради: массы в граммах, теплоёмкость воды 4200 Дж/(кг·°C). */
export const joules = (mGram: number, dt: number) => (C_WATER * mGram * dt) / 1000;
