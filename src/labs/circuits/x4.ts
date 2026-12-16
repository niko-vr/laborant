import { rheostatR, voltmeterOnSource } from '../../circuit/solver';
import { emfReport } from '../../check/report';
import type { EmfReadings } from '../../check/emf';
import { LABS_READY } from '../../data/configs';
import type { LabModule, Reading } from '../types';
import { circuitBench, circuitEquipment, EMPTY_CIRCUIT, type CircuitState } from './circuitLab';

const cfg = LABS_READY['x-4'];
const MAX = cfg.scales.ammeter!.max;

/** Журнал в форме, которую понимает сверка X № 4. */
export function toEmf(readings: Reading[]): EmfReadings {
  const e = readings.find((r) => r.key === 'E')?.value ?? null;
  const byR = new Map<string, { I?: number; U?: number }>();
  for (const r of readings) {
    if (!r.trial || (r.key !== 'I' && r.key !== 'U')) continue;
    byR.set(r.trial, { ...byR.get(r.trial), [r.key]: r.value });
  }
  const loads = [...byR.entries()]
    .filter(([, v]) => v.I !== undefined && v.U !== undefined)
    .map(([t, v]) => ({ R: Number(t.slice(2)), I: v.I!, U: v.U! }));
  return { e, loads };
}

export const X_4: LabModule<CircuitState> = {
  id: 'x-4',
  grade: 'X',
  n: 4,
  title: cfg.title,
  short: cfg.short,
  goal: cfg.goal,
  steps: [
    'Собери цепь: источник, ключ, амперметр и реостат последовательно, вольтметр — к клеммам источника.',
    'При разомкнутом ключе вольтметр показывает ЭДС — запиши её.',
    'Замкни ключ, сними силу тока и напряжение.',
    'Сдвинь ползунок реостата и повтори. Посчитай $r = \\frac{E - U}{I}$.',
  ],
  equipment: circuitEquipment(cfg),
  initial: EMPTY_CIRCUIT,
  Bench: circuitBench(cfg, (s, parts) => {
    const v = s.voltmeter ?? 0;
    const i = s.ammeter ?? 0;
    if (voltmeterOnSource(s) && Math.abs(s.source) < 0.005 && v > 0.1) return [{ key: 'E', value: v }, { key: 'meter', value: 1 }];
    const rheo = parts.find((p) => p.id === 'rheostat');
    if (!rheo || i <= 0.01 || i > MAX || v <= 0.1) return [];
    const trial = `R=${Math.round(rheostatR(rheo.pos) * 10) / 10}`;
    return [
      { key: 'I', value: i, trial },
      { key: 'U', value: v, trial },
      { key: 'meter', value: voltmeterOnSource(s) ? 1 : 0, trial },
    ];
  }),
  notebook: {
    columns: [
      { key: 'E', label: 'E', unit: 'В', digits: 1, tol: 0.1 },
      { key: 'I', label: 'I', unit: 'А', digits: 2, tol: 0.025 },
      { key: 'U', label: 'U', unit: 'В', digits: 1, tol: 0.1 },
    ],
    derived: [{ key: 'r', label: 'r', unit: 'Ом', digits: 2, formula: 'r = \\frac{E - U}{I}', calc: (v) => (v.I > 0 ? (v.E - v.U) / v.I : null) }],
    minRows: 2,
    conclusion: 'внутреннее сопротивление источника около 0,5 Ом.',
  },
  report: (readings) => emfReport(toEmf(readings)),
};
