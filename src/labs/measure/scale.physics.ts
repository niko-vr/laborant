/**
 * VII-1. Цена деления — одно деление шкалы, не интервал между подписями.
 * Линейка: 10 промежутков по 1 мм. Мензурка: 5 промежутков по 4 мл.
 * Термометр: 5 промежутков по 2 °C.
 */

export type ScaleInstrument = {
  id: 'ruler' | 'beaker' | 'thermo';
  title: string;
  trial: string;
  unit: string;
  min: number;
  max: number;
  /** Подписи через столько единиц. */
  major: number;
  /** Одно деление. */
  minor: number;
  /** Где стоит указатель (край, мениск, столбик). */
  pointer: number;
};

export const INSTRUMENTS: ScaleInstrument[] = [
  { id: 'ruler', title: 'Линейка', trial: 'Линейка', unit: 'см', min: 0, max: 15, major: 1, minor: 0.1, pointer: 12.3 },
  { id: 'beaker', title: 'Мензурка', trial: 'Мензурка', unit: 'мл', min: 0, max: 100, major: 20, minor: 4, pointer: 64 },
  { id: 'thermo', title: 'Термометр', trial: 'Термометр', unit: '°C', min: -20, max: 40, major: 10, minor: 2, pointer: 26 },
];

export const instrumentById = (id: string) => INSTRUMENTS.find((item) => item.id === id);

/** Сколько промежутков между соседними подписями. */
export function intervals(item: ScaleInstrument) {
  return Math.round(item.major / item.minor);
}

/** Цена деления. */
export function divisionPrice(item: ScaleInstrument) {
  return item.minor;
}

/**
 * Типичная ошибка: разность подписей делят на число штрихов (промежутков + 1),
 * а не на число промежутков.
 */
export function priceByMarks(item: ScaleInstrument) {
  const gaps = intervals(item);
  return item.major / (gaps + 1);
}

export function onDivision(item: ScaleInstrument, value = item.pointer) {
  const steps = (value - item.min) / item.minor;
  return Math.abs(steps - Math.round(steps)) < 1e-9;
}
