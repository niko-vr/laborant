import type { ComponentType } from 'react';
import type { Report } from '../check/report';
import type { Grade } from '../data/labs';
import type { Notebook, Page } from './notebook';

/**
 * Что прибор действительно показал. Значение точное (из модели), ученик снимает его со шкалы сам;
 * сверка с тетрадью идёт с допуском в половину цены деления.
 */
export type Reading = {
  /** Величина: ключ столбца тетради (`x`, `F`, `t`, `U`…). */
  key: string;
  value: number;
  /** Опыт, к которому относится отсчёт (`m=0.1`, `R=4`, `поверхность=дерево`). Отсчёты одного опыта образуют строку таблицы. */
  trial?: string;
};

export type Equipment = { title: string; note?: string };

export type BenchProps<S> = {
  state: S;
  setState: (fn: (s: S) => S) => void;
  /** Записать устоявшееся показание прибора. Повтор с теми же key и trial заменяет старое. */
  log: (r: Reading) => void;
  readings: Reading[];
  /** Наставник смотрит стол ученика: показываем как есть, ввод выключен. */
  readOnly?: boolean;
};

export type LabModule<S = unknown> = {
  /** `viii-3`, `x-3a` для повышенного уровня. */
  id: string;
  grade: Grade;
  n: number;
  level?: 'base' | 'advanced';
  /** Название дословно по программе. */
  title: string;
  /** 1–3 слова для заголовка стола. */
  short: string;
  goal: string;
  /** Ход работы: короткие шаги, что делать руками. */
  steps: string[];
  equipment: Equipment[];
  /** Состояние стола: сериализуемо (уходит наставнику как снимок). */
  initial: S;
  Bench: ComponentType<BenchProps<S>>;
  notebook: Notebook;
  /** Типичная ошибка ученика, которую вносим в страницу-пример, чтобы показать разбор. */
  slip?: (page: Page) => Page;
  /** Особая сверка (цепи VIII-3 и X-4); иначе — общая по `notebook`. */
  report?: (readings: Reading[]) => Report;
};
