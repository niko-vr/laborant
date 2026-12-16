import { voltmeterOnResistor } from '../../circuit/solver';
import { LABS_READY } from '../../data/configs';
import type { LabModule, Reading } from '../types';
import type { Page } from '../notebook';
import { VOLTAGE_R } from './physics';
import { circuitBench, circuitEquipment, EMPTY_CIRCUIT, type CircuitState } from './circuitLab';

const cfg = LABS_READY['viii-4'];
const I_MAX = cfg.scales.ammeter!.max;
const U_MAX = cfg.scales.voltmeter!.max;

export const VIII_4: LabModule<CircuitState> = {
  id: 'viii-4',
  grade: 'VIII',
  n: 4,
  title: cfg.title,
  short: cfg.short,
  goal: cfg.goal,
  steps: [
    'Поставь источник, резистор, ключ, амперметр и вольтметр.',
    'Соедини цепь: амперметр последовательно с резистором, вольтметр — параллельно ему.',
    'Замкни ключ и сними показания силы тока и напряжения.',
    'Посчитай $R = \\frac{U}{I}$.',
  ],
  equipment: circuitEquipment(cfg),
  initial: EMPTY_CIRCUIT,
  Bench: circuitBench(cfg, (s, parts) => {
    const key = parts.find((p) => p.id === 'key');
    if (!key?.closed || !voltmeterOnResistor(s)) return [];
    const i = s.ammeter ?? 0;
    const u = s.voltmeter ?? 0;
    if (i <= 0.01 || i > I_MAX || u <= 0.05 || u > U_MAX) return [];
    const out: Reading[] = [
      { key: 'I', value: i },
      { key: 'U', value: u },
    ];
    return out;
  }),
  notebook: {
    columns: [
      { key: 'I', label: 'I', unit: 'А', digits: 2, tol: 0.025 },
      { key: 'U', label: 'U', unit: 'В', digits: 1, tol: 0.1 },
    ],
    derived: [{ key: 'R', label: 'R', unit: 'Ом', digits: 1, formula: 'R = \\frac{U}{I}', calc: (v) => (v.I > 1e-6 ? v.U / v.I : null) }],
    minRows: 1,
    maxRows: 1,
    result: {
      key: 'R',
      label: 'R',
      unit: 'Ом',
      digits: 1,
      formula: 'R = \\frac{U}{I}',
      calc: (rows) => {
        const r = rows[0];
        return r && r.I > 1e-6 ? r.U / r.I : null;
      },
      truth: VOLTAGE_R,
      rel: 0.08,
    },
    conclusion: 'сопротивление проводника около 10 Ом.',
  },
  slip: (page: Page) => {
    const r = page.rows[0];
    if (!r) return page;
    const wrong = Math.round(r.values.U * r.values.I * 10) / 10;
    return { ...page, rows: [{ ...r, values: { ...r.values, R: wrong } }], result: wrong };
  },
};