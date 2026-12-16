import { LAMP_CIRCUIT, SOURCE_R, type Circuit, type PartKind } from '../circuit/solver';
import type { Grade } from './labs';

export type Meter = 'ammeter' | 'voltmeter';

export type Scale = {
  max: number;
  /** Подписанные деления. */
  major: number;
  /** Удлинённые штрихи между подписями. */
  mid: number;
  /** Цена деления. */
  minor: number;
  unit: 'А' | 'В';
};

export type LabId = 'viii-3' | 'viii-4' | 'viii-5' | 'viii-6' | 'x-4';

export type LabConfig = {
  id: LabId;
  grade: Grade;
  n: number;
  title: string;
  short: string;
  goal: string;
  kit: PartKind[];
  circuit: Circuit;
  sourceLabel: string | null;
  scales: Partial<Record<Meter, Scale>>;
  spots: Partial<Record<PartKind, [number, number]>>;
  equipment: Partial<Record<PartKind, string>>;
  notebook: string;
};

export const LABS_READY: Record<LabId, LabConfig> = {
  'viii-3': {
    id: 'viii-3',
    grade: 'VIII',
    n: 3,
    title: 'Сборка электрической цепи и измерение силы тока в ней',
    short: 'Сила тока',
    goal: 'Собрать электрическую цепь и измерить силу тока в разных её участках.',
    kit: ['source', 'lamp', 'key', 'ammeter'],
    circuit: LAMP_CIRCUIT,
    sourceLabel: '4,5 В',
    scales: { ammeter: { max: 0.6, major: 0.2, mid: 0.1, minor: 0.02, unit: 'А' } },
    spots: { source: [0.27, 0.78], key: [0.73, 0.8], lamp: [0.75, 0.3], ammeter: [0.29, 0.3] },
    equipment: {
      source: 'Источник тока 4,5 В',
      lamp: 'Лампа на подставке',
      key: 'Ключ',
      ammeter: 'Амперметр (0–0,6 А)',
    },
    notebook: 'Таблица и вывод — в твоей тетради.',
  },
  'viii-4': {
    id: 'viii-4',
    grade: 'VIII',
    n: 4,
    title: 'Измерение электрического напряжения и сопротивления проводника',
    short: 'U и R',
    goal: 'Измерить напряжение на проводнике и силу тока в нём, найти сопротивление по закону Ома.',
    kit: ['source', 'resistor', 'key', 'ammeter', 'voltmeter'],
    circuit: { emf: 4.5, internalR: SOURCE_R, r: { resistor: 10 } },
    sourceLabel: '4,5 В',
    scales: {
      ammeter: { max: 1, major: 0.2, mid: 0.1, minor: 0.05, unit: 'А' },
      voltmeter: { max: 6, major: 1, mid: 1, minor: 0.2, unit: 'В' },
    },
    spots: { source: [0.25, 0.82], key: [0.74, 0.84], resistor: [0.5, 0.28], ammeter: [0.28, 0.42], voltmeter: [0.72, 0.38] },
    equipment: {
      source: 'Источник тока 4,5 В',
      resistor: 'Резистор (неизвестное R)',
      key: 'Ключ',
      ammeter: 'Амперметр (0–1 А)',
      voltmeter: 'Вольтметр (0–6 В)',
    },
    notebook: 'Таблица с I, U и R — в твоей тетради.',
  },
  'viii-5': {
    id: 'viii-5',
    grade: 'VIII',
    n: 5,
    title: 'Изучение последовательного соединения проводников',
    short: 'Последовательно',
    goal: 'Собрать последовательную цепь и проверить, что напряжения на участках складываются, а сила тока одинакова.',
    kit: ['source', 'r1', 'r2', 'key', 'ammeter', 'voltmeter'],
    circuit: { emf: 4.5, internalR: SOURCE_R, r: { r1: 4, r2: 6 } },
    sourceLabel: '4,5 В',
    scales: {
      ammeter: { max: 1, major: 0.2, mid: 0.1, minor: 0.05, unit: 'А' },
      voltmeter: { max: 6, major: 1, mid: 1, minor: 0.2, unit: 'В' },
    },
    spots: { source: [0.24, 0.84], key: [0.76, 0.85], r1: [0.32, 0.32], r2: [0.68, 0.32], ammeter: [0.5, 0.55], voltmeter: [0.5, 0.72] },
    equipment: {
      source: 'Источник тока 4,5 В',
      r1: 'Резистор R₁ (4 Ом)',
      r2: 'Резистор R₂ (6 Ом)',
      key: 'Ключ',
      ammeter: 'Амперметр (0–1 А)',
      voltmeter: 'Вольтметр (0–6 В)',
    },
    notebook: 'Таблица U₁, U₂, U, I и R — в твоей тетради.',
  },
  'viii-6': {
    id: 'viii-6',
    grade: 'VIII',
    n: 6,
    title: 'Изучение параллельного соединения проводников',
    short: 'Параллельно',
    goal: 'Собрать параллельную цепь и проверить, что токи ветвей складываются, а напряжение общее.',
    kit: ['source', 'r1', 'r2', 'key', 'ammeter', 'voltmeter', 'junctionA', 'junctionB'],
    circuit: { emf: 4.5, internalR: SOURCE_R, r: { r1: 6, r2: 3 } },
    sourceLabel: '4,5 В',
    scales: {
      ammeter: { max: 3, major: 1, mid: 0.5, minor: 0.1, unit: 'А' },
      voltmeter: { max: 6, major: 1, mid: 1, minor: 0.2, unit: 'В' },
    },
    spots: {
      source: [0.22, 0.86],
      key: [0.78, 0.86],
      junctionA: [0.35, 0.38],
      junctionB: [0.65, 0.38],
      r1: [0.3, 0.58],
      r2: [0.7, 0.58],
      ammeter: [0.5, 0.7],
      voltmeter: [0.5, 0.22],
    },
    equipment: {
      source: 'Источник тока 4,5 В',
      r1: 'Резистор R₁ (6 Ом)',
      r2: 'Резистор R₂ (3 Ом)',
      key: 'Ключ',
      ammeter: 'Амперметр (0–3 А)',
      voltmeter: 'Вольтметр (0–6 В)',
      junctionA: 'Колодка A',
      junctionB: 'Колодка B',
    },
    notebook: 'Таблица I₁, I₂, I и U — в твоей тетради.',
  },
  'x-4': {
    id: 'x-4',
    grade: 'X',
    n: 4,
    title: 'Измерение ЭДС и внутреннего сопротивления источника тока',
    short: 'ЭДС и r',
    goal: 'Измерить ЭДС источника тока и его внутреннее сопротивление.',
    kit: ['source', 'key', 'ammeter', 'voltmeter', 'rheostat'],
    circuit: { emf: 4.5, internalR: 0.5 },
    sourceLabel: null,
    scales: {
      ammeter: { max: 1, major: 0.2, mid: 0.1, minor: 0.05, unit: 'А' },
      voltmeter: { max: 6, major: 1, mid: 1, minor: 0.2, unit: 'В' },
    },
    spots: { source: [0.25, 0.84], key: [0.74, 0.85], ammeter: [0.27, 0.2], voltmeter: [0.73, 0.2], rheostat: [0.5, 0.53] },
    equipment: {
      source: 'Источник тока',
      key: 'Ключ',
      ammeter: 'Амперметр (0–1 А)',
      voltmeter: 'Вольтметр (0–6 В)',
      rheostat: 'Реостат (0–10 Ом)',
    },
    notebook: 'Таблица, расчёт r и вывод — в твоей тетради.',
  },
};

export const FLAGSHIP: LabId = 'x-4';
