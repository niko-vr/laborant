import { useCallback, useEffect, useMemo, useState } from 'react';
import { Bench } from '../../bench/Bench';
import type { PartKind, Placed, Solution, Wire } from '../../circuit/solver';
import type { LabConfig, LabId } from '../../data/configs';
import type { BenchProps, Equipment, Reading } from '../types';
import { buildX4Guide } from './x4Guide';

export type CircuitState = { parts: Placed[]; wires: Wire[] };
export const EMPTY_CIRCUIT: CircuitState = { parts: [], wires: [] };

/**
 * Аккуратная стартовая раскладка: приборы встают по контуру цепи (источник и ключ внизу,
 * измерители и резисторы выше), а не по углам. Меняет только точки постановки, решатель не трогает.
 */
export const TIDY_SPOTS: Record<LabId, Partial<Record<PartKind, [number, number]>>> = {
  'viii-3': { source: [0.2, 0.8], ammeter: [0.2, 0.25], lamp: [0.8, 0.25], key: [0.8, 0.8] },
  'viii-4': { source: [0.18, 0.82], ammeter: [0.18, 0.26], resistor: [0.52, 0.2], voltmeter: [0.44, 0.56], key: [0.84, 0.82] },
  'viii-5': { source: [0.16, 0.86], r1: [0.3, 0.2], r2: [0.7, 0.2], ammeter: [0.84, 0.52], key: [0.52, 0.88], voltmeter: [0.48, 0.54] },
  'viii-6': { source: [0.15, 0.86], ammeter: [0.5, 0.8], key: [0.85, 0.86], junctionA: [0.16, 0.2], junctionB: [0.84, 0.2], r1: [0.27, 0.5], r2: [0.73, 0.5], voltmeter: [0.5, 0.2] },
  'x-4': { source: [0.2, 0.82], voltmeter: [0.2, 0.32], rheostat: [0.5, 0.2], key: [0.5, 0.74], ammeter: [0.82, 0.82] },
};

/** Узкий стол (телефон): отдельные точки постановки, чтобы вольтметр и реостат не перекрывались. */
export const NARROW_TIDY_SPOTS: Partial<Record<LabId, Partial<Record<PartKind, [number, number]>>>> = {
  'x-4': { source: [0.2, 0.82], voltmeter: [0.19, 0.4], rheostat: [0.69, 0.23], key: [0.5, 0.64], ammeter: [0.82, 0.8] },
};

/** Ширина стола меньше 640 px: раскладка выбирается по ширине окна. */
function useNarrowBench() {
  const [narrow, setNarrow] = useState(() =>
    typeof window !== 'undefined' && typeof window.matchMedia === 'function'
      ? window.matchMedia('(max-width: 640px)').matches
      : false,
  );
  useEffect(() => {
    if (typeof window === 'undefined' || typeof window.matchMedia !== 'function') return;
    const mq = window.matchMedia('(max-width: 640px)');
    const update = () => setNarrow(mq.matches);
    update();
    if (typeof mq.addEventListener === 'function') mq.addEventListener('change', update);
    else mq.addListener?.(update);
    return () => {
      if (typeof mq.removeEventListener === 'function') mq.removeEventListener('change', update);
      else mq.removeListener?.(update);
    };
  }, []);
  return narrow;
}

/** Стол для электрических цепей: общий конструктор Bench и правило, какие показания писать в журнал. */
export function circuitBench(cfg: LabConfig, toReadings: (s: Solution, parts: Placed[]) => Reading[]) {
  return function CircuitLab({ state, setState, log, readings, readOnly }: BenchProps<CircuitState>) {
    const narrow = useNarrowBench();
    // Раскладка из темы: если для работы задана аккуратная сетка, приборы встают по ней.
    const layout = useMemo<LabConfig>(() => {
      const base = TIDY_SPOTS[cfg.id];
      const narrowSpots = narrow ? NARROW_TIDY_SPOTS[cfg.id] : undefined;
      return { ...cfg, spots: narrowSpots && base ? { ...base, ...narrowSpots } : base ?? cfg.spots };
    }, [cfg, narrow]);
    const setParts = useCallback((fn: (p: Placed[]) => Placed[]) => setState((s) => ({ ...s, parts: fn(s.parts) })), [setState]);
    const setWires = useCallback((fn: (w: Wire[]) => Wire[]) => setState((s) => ({ ...s, wires: fn(s.wires) })), [setState]);
    const onStable = useCallback((s: Solution, parts: Placed[]) => toReadings(s, parts).forEach(log), [log]);
    const guide = cfg.id === 'x-4' ? buildX4Guide(state, readings) : null;
    return (
      <Bench
        lab={layout}
        parts={state.parts}
        wires={state.wires}
        setParts={setParts}
        setWires={setWires}
        onStable={onStable}
        readOnly={readOnly}
        guide={guide}
      />
    );
  };
}

export const circuitEquipment = (cfg: LabConfig): Equipment[] => [
  ...cfg.kit.map((k) => ({ title: cfg.equipment[k] ?? k })),
  { title: 'Соединительные провода' },
];
