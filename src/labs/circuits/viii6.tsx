import { ammeterParallelBranch, solve, type Circuit, type Placed, type Solution, type Wire } from '../../circuit/solver';
import { LABS_READY } from '../../data/configs';
import type { LabModule, Reading } from '../types';
import type { Page } from '../notebook';
import { checkPage, measuredText, samplePage, type Item } from '../notebook';
import { NotebookPage } from '../NotebookPage';
import type { Report } from '../../check/report';
import { parallelSumOk } from './physics';
import { circuitBench, circuitEquipment, EMPTY_CIRCUIT, type CircuitState } from './circuitLab';

const cfg = LABS_READY['viii-6'];
const I_MAX = cfg.scales.ammeter!.max;
const LIMITS = { ammeterMax: I_MAX };
export type VIII6Limits = { ammeterMax: number };

const branchKey: Record<string, Reading['key']> = { main: 'I', r1: 'I1', r2: 'I2' };
const branchTrial: Record<string, string> = { main: 'amm:main', r1: 'amm:r1', r2: 'amm:r2' };

const safe = (v: number | null | undefined) => (typeof v === 'number' && Number.isFinite(v) ? (Object.is(v, -0) ? 0 : v) : 0);

/** Отсчёт VIII-6 строго из решения цепи: ток той ветви, где амперметр стоит последовательно. */
export function readingsFromVIII6(s: Solution, parts: Placed[], limits: VIII6Limits = LIMITS): Reading[] {
  const key = parts.find((p) => p.id === 'key');
  if (!key?.closed) return [];
  const i = safe(s.ammeter);
  if (i <= 0.01 || i > limits.ammeterMax) return [];
  const branch = ammeterParallelBranch(s);
  if (!branch) return [];
  const keyCol = branchKey[branch];
  if (!keyCol) return [];
  return [{ key: keyCol, value: i, trial: branchTrial[branch] }];
}

export function readVIII6(parts: Placed[], wires: Wire[], circuit: Circuit = cfg.circuit, limits: VIII6Limits = LIMITS): Reading[] {
  return readingsFromVIII6(solve(parts, wires, circuit), parts, limits);
}

export const VIII_6: LabModule<CircuitState> = {
  id: 'viii-6',
  grade: 'VIII',
  n: 6,
  title: cfg.title,
  short: cfg.short,
  goal: cfg.goal,
  steps: [
    'Поставь колодки A и B, резисторы, источник, ключ и амперметр.',
    'Собери параллельную цепь: резисторы между колодками, амперметр — последовательно в главную ветвь.',
    'Запиши ток главной ветви I, затем переставь амперметр последовательно в ветви R₁ и R₂ — сними I₁ и I₂.',
    'Проверь, что $I = I_1 + I_2$.',
  ],
  equipment: circuitEquipment(cfg),
  initial: EMPTY_CIRCUIT,
  Bench: circuitBench(cfg, (s, parts) => readingsFromVIII6(s, parts)),
  notebook: {
    columns: [
      { key: 'I1', label: 'I_1', unit: 'А', digits: 2, tol: 0.05 },
      { key: 'I2', label: 'I_2', unit: 'А', digits: 2, tol: 0.05 },
      { key: 'I', label: 'I', unit: 'А', digits: 2, tol: 0.05 },
    ],
    minRows: 1,
    maxRows: 1,
    conclusion: 'в параллельной цепи сила тока в главной ветви равна сумме токов ветвей.',
  },
  slip: (page: Page) => {
    const r = page.rows[0];
    if (!r) return page;
    const { I1, I2, I } = r.values;
    if (I1 !== undefined && I2 !== undefined && I !== undefined) {
      return { ...page, rows: [{ ...r, values: { ...r.values, I: I2 } }] };
    }
    return page;
  },
  report: (readings): Report => {
    const nb = VIII_6.notebook;
    const flat: Reading[] = readings.map((r) => ({ ...r, trial: undefined }));
    const page = samplePage(nb, flat, VIII_6.slip);
    const items: Item[] = page ? checkPage(nb, page, flat) : [];
    if (page?.rows[0]) {
      const v = page.rows[0].values;
      if (v.I1 !== undefined && v.I2 !== undefined && v.I !== undefined) {
        const ok = parallelSumOk(v.I1, v.I2, v.I);
        items.push({
          label: 'Проверка: I = I₁ + I₂',
          ok,
          text: ok ? 'Сумма токов сходится.' : `По приборам $I_1 + I_2$ ≈ ${(v.I1 + v.I2).toFixed(2).replace('.', ',')} А.`,
        });
      }
    }
    return {
      ready: page !== null,
      page: page ? <NotebookPage nb={nb} page={page} title={`Лабораторная работа № ${VIII_6.n}`} /> : null,
      measured: measuredText(nb, flat),
      items,
    };
  },
};
