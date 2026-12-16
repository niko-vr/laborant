import { ammeterPlacement } from '../../circuit/solver';
import { currentReport } from '../../check/report';
import { LABS_READY } from '../../data/configs';
import type { LabModule } from '../types';
import { circuitBench, circuitEquipment, EMPTY_CIRCUIT, type CircuitState } from './circuitLab';

const cfg = LABS_READY['viii-3'];
const MAX = cfg.scales.ammeter!.max;

export const VIII_3: LabModule<CircuitState> = {
  id: 'viii-3',
  grade: 'VIII',
  n: 3,
  title: cfg.title,
  short: cfg.short,
  goal: cfg.goal,
  steps: [
    'Поставь на стол источник, лампу, ключ и амперметр.',
    'Соедини их проводами в одну цепь, амперметр — последовательно.',
    'Замкни ключ и сними показание амперметра.',
    'Переставь амперметр в другое место цепи и сними показание ещё раз.',
  ],
  equipment: circuitEquipment(cfg),
  initial: EMPTY_CIRCUIT,
  Bench: circuitBench(cfg, (s, parts) => {
    const amps = s.ammeter ?? 0;
    if (!(amps > 0.004 && amps <= MAX)) return [];
    return [{ key: 'I', value: amps, trial: ammeterPlacement(parts, s) }];
  }),
  notebook: {
    trial: { label: 'Где амперметр' },
    columns: [{ key: 'I', label: 'I', unit: 'А', digits: 2, tol: 0.01 }],
    minRows: 2,
    conclusion: 'сила тока во всех участках последовательной цепи одинакова.',
  },
  report: (readings) => currentReport(readings.filter((r) => r.key === 'I').map((r) => ({ placement: r.trial ?? '', value: r.value }))),
};
