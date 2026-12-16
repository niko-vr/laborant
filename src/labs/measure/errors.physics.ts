/**
 * IX-1. Абсолютная погрешность прямого отсчёта — половина цены деления.
 * Относительная ε = Δ / x · 100 %.
 * Четыре прибора: линейка 12,3 см (0,1 см), мензурка 64 мл (4 мл),
 * секундомер 2,24 с (0,02 с), термометр 24 °C (1 °C).
 */

export type Measure = {
  id: 'length' | 'volume' | 'time' | 'temp';
  trial: string;
  title: string;
  unit: string;
  division: number;
  value: number;
  /** Знаков после запятой в записи отсчёта. */
  digits: number;
};

export const MEASURES: Measure[] = [
  { id: 'length', trial: 'Длина', title: 'Длина бруска', unit: 'см', division: 0.1, value: 12.3, digits: 1 },
  { id: 'volume', trial: 'Объём', title: 'Объём воды', unit: 'мл', division: 4, value: 64, digits: 0 },
  { id: 'time', trial: 'Время', title: 'Время', unit: 'с', division: 0.02, value: 2.24, digits: 2 },
  { id: 'temp', trial: 'Темп.', title: 'Температура воды', unit: '°C', division: 1, value: 24, digits: 0 },
];

export function absoluteError(division: number) {
  return division / 2;
}

/** Относительная погрешность в процентах. */
export function relativeError(division: number, value: number) {
  if (!(value > 0)) return 0;
  return (absoluteError(division) / value) * 100;
}

export function measureById(id: string) {
  return MEASURES.find((item) => item.id === id);
}
