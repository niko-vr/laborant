import { LABS_READY } from '../../data/configs';
import { solve, voltmeterOnSource, type End, type PartKind, type Placed, type Wire } from '../../circuit/solver';
import type { Reading } from '../types';

export type X4State = { parts: Placed[]; wires: Wire[] };

export type X4Focus =
  | { kind: 'tray'; part: PartKind }
  | { kind: 'part'; part: PartKind }
  | { kind: 'terminals'; ends: [End, End] }
  | { kind: 'slider' }
  | { kind: 'check' }
  | null;

export type X4Stage = 'parts' | 'series' | 'voltmeter' | 'emf' | 'trial1' | 'trial2' | 'check';

export type X4Guide = {
  stage: X4Stage;
  stageNumber: number;
  stageTotal: number;
  /** Какой пункт «Хода работы» сейчас активен. */
  activeStep: number;
  focus: X4Focus;
  text: string;
  ready: boolean;
};

export type X4Hint = { text: string; ready: boolean; guide: X4Guide };

const STAGE: Record<X4Stage, { number: number; activeStep: number }> = {
  parts: { number: 1, activeStep: 0 },
  series: { number: 2, activeStep: 0 },
  voltmeter: { number: 3, activeStep: 0 },
  emf: { number: 4, activeStep: 1 },
  trial1: { number: 5, activeStep: 2 },
  trial2: { number: 6, activeStep: 3 },
  check: { number: 7, activeStep: 3 },
};
const STAGE_TOTAL = 7;

const PART_ORDER: PartKind[] = ['source', 'key', 'ammeter', 'voltmeter', 'rheostat'];
const PART_RU: Partial<Record<PartKind, string>> = {
  source: 'источник',
  key: 'ключ',
  ammeter: 'амперметр',
  voltmeter: 'вольтметр',
  rheostat: 'реостат',
};

const end = (part: PartKind, term: string): End => ({ part, term });

const WIRE_PATH: { a: End; b: End; stage: 'series' | 'voltmeter'; text: string }[] = [
  {
    a: end('source', '+'),
    b: end('key', 'a'),
    stage: 'series',
    text: 'Соедини «+» источника с левой клеммой ключа: коснись одной клеммы, затем второй.',
  },
  {
    a: end('key', 'b'),
    b: end('ammeter', '+'),
    stage: 'series',
    text: 'Соедини правую клемму ключа с «+» амперметра: коснись одной клеммы, затем второй.',
  },
  {
    a: end('ammeter', '-'),
    b: end('rheostat', 'a'),
    stage: 'series',
    text: 'Соедини «−» амперметра с левой клеммой реостата: коснись одной клеммы, затем второй.',
  },
  {
    a: end('rheostat', 'b'),
    b: end('source', '-'),
    stage: 'series',
    text: 'Соедини правую клемму реостата с «−» источника: коснись одной клеммы, затем второй.',
  },
  {
    a: end('voltmeter', '+'),
    b: end('source', '+'),
    stage: 'voltmeter',
    text: 'Подключи вольтметр: соедини «+» вольтметра с «+» источника.',
  },
  {
    a: end('voltmeter', '-'),
    b: end('source', '-'),
    stage: 'voltmeter',
    text: 'Соедини «−» вольтметра с «−» источника: коснись одной клеммы, затем второй.',
  },
];

const same = (a: End, b: End) => a.part === b.part && a.term === b.term;

const hasWire = (wires: Wire[], a: End, b: End) =>
  wires.some((w) => (same(w.a, a) && same(w.b, b)) || (same(w.a, b) && same(w.b, a)));

function guide(stage: X4Stage, text: string, focus: X4Focus, ready = false): X4Guide {
  const meta = STAGE[stage];
  return { stage, stageNumber: meta.number, stageTotal: STAGE_TOTAL, activeStep: meta.activeStep, focus, text, ready };
}

/** Следующее действие лабораторной X № 4: приборы → последовательная цепь → вольтметр → ЭДС → два опыта → проверка. */
export function buildX4Guide(state: X4State | null | undefined, readings: Reading[] = [], minRows = 2): X4Guide {
  const s = state ?? { parts: [], wires: [] };
  const parts = s.parts ?? [];
  const wires = s.wires ?? [];

  const missing = PART_ORDER.filter((id) => !parts.some((p) => p.id === id));
  if (missing.length > 0) {
    const id = missing[0];
    return guide(
      'parts',
      `Поставь на стол ${PART_RU[id] ?? id}: нажми на него в комплекте внизу или перетащи на стол.`,
      { kind: 'tray', part: id },
    );
  }

  const nextWire = WIRE_PATH.find((w) => !hasWire(wires, w.a, w.b));
  if (nextWire) {
    return guide(nextWire.stage, nextWire.text, { kind: 'terminals', ends: [nextWire.a, nextWire.b] });
  }

  const cfg = LABS_READY['x-4'];
  const sol = solve(parts, wires, cfg.circuit);
  const key = parts.find((p) => p.id === 'key');
  const hasE = readings.some((r) => r.key === 'E');
  const trialCount = new Set(readings.filter((r) => r.key === 'I' && r.trial).map((r) => r.trial)).size;

  if (!voltmeterOnSource(sol)) {
    return guide(
      'voltmeter',
      'Вольтметр должен стоять на клеммах источника: «+» к «+», «−» к «−». Проверь провода вольтметра.',
      { kind: 'terminals', ends: [end('voltmeter', '+'), end('source', '+')] },
    );
  }

  if (!hasE) {
    if (!key || key.closed) {
      return guide('emf', 'Разомкни ключ — коснись его на столе. При разомкнутой цепи вольтметр покажет ЭДС.', {
        kind: 'part',
        part: 'key',
      });
    }
    if (Math.abs(sol.ammeter ?? 0) < 0.005) {
      return guide('emf', 'Вольтметр показывает ЭДС. Подожди секунду — показание запишется в журнал само.', {
        kind: 'part',
        part: 'voltmeter',
      });
    }
    return guide('emf', 'Разомкни ключ — коснись его на столе.', { kind: 'part', part: 'key' });
  }

  if (!key || !key.closed) {
    return guide('trial1', 'ЭДС записана. Замкни ключ — коснись его на столе.', { kind: 'part', part: 'key' });
  }
  if (trialCount === 0) {
    if (Math.abs(sol.ammeter ?? 0) <= 0.01) {
      return guide(
        'trial1',
        'Проверь последовательную цепь: источник → ключ → амперметр → реостат → источник. Вольтметр остаётся на источнике.',
        null,
      );
    }
    return guide('trial1', 'Стрелки движутся. Показания I и U запишутся в журнал через секунду.', null);
  }
  if (trialCount < minRows) {
    return guide(
      'trial2',
      `Первая строка готова. Сдвинь ползунок реостата влево и повтори опыт — нужна ещё одна строка (${trialCount} из ${minRows}).`,
      { kind: 'slider' },
    );
  }
  return guide('check', 'Данных достаточно. Нажми «Проверить тетрадь» — сверю таблицу с приборами.', { kind: 'check' }, true);
}

export function nextX4Hint(
  state: X4State | null | undefined,
  readings: Reading[] = [],
  fault: string | null = null,
  minRows = 2,
): X4Hint {
  const base = buildX4Guide(state, readings, minRows);
  if (fault) {
    const text = `Ошибка: ${fault}. Исправь соединение — и можно продолжать.`;
    return { text, ready: false, guide: { ...base, text, ready: false } };
  }
  return { text: base.text, ready: base.ready, guide: base };
}
