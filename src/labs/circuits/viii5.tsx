import { ammeterAcrossResistor, solve, voltmeterSeriesTarget, type Circuit, type Placed, type Solution, type Wire } from '../../circuit/solver';
import { LABS_READY } from '../../data/configs';
import type { LabModule, Reading } from '../types';
import type { Page } from '../notebook';
import { checkPage, measuredText, samplePage, type Item } from '../notebook';
import { NotebookPage } from '../NotebookPage';
import { SERIES_R1, SERIES_R2, seriesSumOk } from './physics';
import { circuitBench, circuitEquipment, EMPTY_CIRCUIT, type CircuitState } from './circuitLab';
import type { Report } from '../../check/report';

const cfg = LABS_READY['viii-5'];
const I_MAX = cfg.scales.ammeter!.max;
const U_MAX = cfg.scales.voltmeter!.max;
const LIMITS = { ammeterMax: I_MAX, voltmeterMax: U_MAX };
export type VIII5Limits = { ammeterMax: number; voltmeterMax: number };

const safe = (v: number | null | undefined) => (typeof v === 'number' && Number.isFinite(v) ? (Object.is(v, -0) ? 0 : v) : 0);

/** Отсчёты VIII-5 строго из решения цепи: I, затем U₁ / U₂ / U в выбранном диапазоне шкал. */
export function readingsFromVIII5(s: Solution, parts: Placed[], limits: VIII5Limits = LIMITS): Reading[] {
  const key = parts.find((p) => p.id === 'key');
  if (!key?.closed) return [];
  // Если амперметр стоит параллельно резистору, он измеряет не ток последовательной цепи.
  if (ammeterAcrossResistor(s, 'r1') || ammeterAcrossResistor(s, 'r2')) return [];
  const i = safe(s.ammeter);
  const u = safe(s.voltmeter);
  const out: Reading[] = [];
  if (i > 0.01 && i <= limits.ammeterMax) out.push({ key: 'I', value: i });
  if (u <= 0.05 || u > limits.voltmeterMax) return out;
  const t = voltmeterSeriesTarget(s);
  if (t === 'r1') out.push({ key: 'U1', value: u, trial: 'volt:r1' });
  if (t === 'r2') out.push({ key: 'U2', value: u, trial: 'volt:r2' });
  if (t === 'both') out.push({ key: 'U', value: u, trial: 'volt:both' });
  return out;
}

export function readVIII5(parts: Placed[], wires: Wire[], circuit: Circuit = cfg.circuit, limits: VIII5Limits = LIMITS): Reading[] {
  return readingsFromVIII5(solve(parts, wires, circuit), parts, limits);
}

export const VIII_5: LabModule<CircuitState> = {
  id: 'viii-5',
  grade: 'VIII',
  n: 5,
  title: cfg.title,
  short: cfg.short,
  goal: cfg.goal,
  steps: [
    'Собери последовательную цепь: источник, ключ, R₁, R₂ и амперметр.',
    'Замкни ключ и запиши силу тока I.',
    'Подключи вольтметр параллельно: к концам R₁ — U₁; затем к концам R₂ — U₂; к концам обоих сразу — U.',
    'Проверь, что $U = U_1 + U_2$, и найди $R = \\\\frac{U}{I}$.',
  ],
  equipment: circuitEquipment(cfg),
  initial: EMPTY_CIRCUIT,
  Bench: circuitBench(cfg, (s, parts) => readingsFromVIII5(s, parts)),
  notebook: {
    columns: [
      { key: 'I', label: 'I', unit: 'А', digits: 2, tol: 0.025 },
      { key: 'U1', label: 'U_1', unit: 'В', digits: 1, tol: 0.1 },
      { key: 'U2', label: 'U_2', unit: 'В', digits: 1, tol: 0.1 },
      { key: 'U', label: 'U', unit: 'В', digits: 1, tol: 0.1 },
    ],
    derived: [{ key: 'R', label: 'R', unit: 'Ом', digits: 1, formula: 'R = \\\\frac{U}{I}', calc: (v) => (v.I > 1e-6 && v.U ? v.U / v.I : null) }],
    minRows: 1,
    maxRows: 1,
    result: {
      key: 'R',
      label: 'R',
      unit: 'Ом',
      digits: 1,
      calc: (rows) => {
        const r = rows[0];
        return r && r.I > 1e-6 && r.U ? r.U / r.I : null;
      },
      truth: SERIES_R1 + SERIES_R2,
      rel: 0.08,
    },
    conclusion: 'в последовательной цепи $U = U_1 + U_2$, сила тока на всех участках одинакова.',
  },
  slip: (page: Page) => {
    const r = page.rows[0];
    if (!r) return page;
    const { U1, U2, U } = r.values;
    if (U1 !== undefined && U2 !== undefined && U !== undefined && r.values.I > 0) {
      const R = Math.round((U1 / r.values.I) * 10) / 10;
      return { ...page, rows: [{ ...r, values: { ...r.values, U: U1, R } }], result: R };
    }
    return page;
  },
  report: (readings): Report => {
    const nb = VIII_5.notebook;
    const flat: Reading[] = readings.map((r) => ({ ...r, trial: undefined }));
    const page = samplePage(nb, flat, VIII_5.slip);
    const items: Item[] = page ? checkPage(nb, page, flat) : [];
    if (page?.rows[0]) {
      const v = page.rows[0].values;
      if (v.U1 !== undefined && v.U2 !== undefined && v.U !== undefined) {
        const ok = seriesSumOk(v.U1, v.U2, v.U);
        items.push({
          label: 'Проверка: U = U₁ + U₂',
          ok,
          text: ok ? 'Сумма напряжений сходится.' : `По приборам $U_1 + U_2$ ≈ ${(v.U1 + v.U2).toFixed(1).replace('.', ',')} В.`,
        });
      }
    }
    return {
      ready: page !== null,
      page: page ? <NotebookPage nb={nb} page={page} title={`Лабораторная работа № ${VIII_5.n}`} /> : null,
      measured: measuredText(nb, flat),
      items,
    };
  },
};
