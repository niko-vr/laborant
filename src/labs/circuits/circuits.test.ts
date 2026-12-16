import { describe, expect, it } from 'vitest';
import { diagnose, explain } from '../../circuit/diagnose';
import { ammeterParallelBranch, solve, voltmeterOnResistor, voltmeterSeriesTarget, type Placed, type Wire } from '../../circuit/solver';
import { checkPage, samplePage } from '../notebook';
import { expectParallel, expectSeries, expectVoltage, parallelSumOk, seriesSumOk } from './physics';
import { VIII_4 } from './viii4';
import { VIII_5, readVIII5, readingsFromVIII5 } from './viii5';
import { VIII_6, readVIII6, readingsFromVIII6 } from './viii6';

const w = (id: string, a: string, b: string): Wire => {
  const end = (s: string) => {
    const [part, term] = s.split(':');
    return { part: part as Wire['a']['part'], term };
  };
  return { id, a: end(a), b: end(b) };
};

describe('VIII-4: напряжение и R', () => {
  it('модель даёт R ≈ 10 Ом', () => {
    const { I, U, R } = expectVoltage();
    expect(I).toBeGreaterThan(0.35);
    expect(U).toBeGreaterThan(4);
    expect(R).not.toBeNull();
    expect(R!).toBeCloseTo(10, 0);
  });

  it('честная страница проходит, slip ловится', () => {
    const { I, U } = expectVoltage();
    const rs = [
      { key: 'I', value: I },
      { key: 'U', value: U },
    ];
    const page = samplePage(VIII_4.notebook, rs)!;
    expect(checkPage(VIII_4.notebook, page, rs).every((i) => i.ok)).toBe(true);
    const bad = samplePage(VIII_4.notebook, rs, VIII_4.slip)!;
    const items = checkPage(VIII_4.notebook, bad, rs);
    expect(items.some((i) => !i.ok)).toBe(true);
  });
});

describe('VIII-5: последовательное соединение', () => {
  it('U = U1 + U2', () => {
    const e = expectSeries();
    expect(seriesSumOk(e.U1, e.U2, e.U)).toBe(true);
    expect(e.R).toBeCloseTo(10, 0);
  });

  it('вольтметр на R₁ определяется', () => {
    const parts = [
      { id: 'source' as const, x: 0, y: 0 },
      { id: 'r1' as const, x: 0, y: 0 },
      { id: 'r2' as const, x: 0, y: 0 },
      { id: 'ammeter' as const, x: 0, y: 0 },
      { id: 'voltmeter' as const, x: 0, y: 0 },
      { id: 'key' as const, x: 0, y: 0, closed: true },
    ];
    const wires = [
      w('w1', 'source:+', 'key:b'),
      w('w2', 'key:a', 'r1:a'),
      w('w3', 'r1:b', 'r2:a'),
      w('w4', 'r2:b', 'ammeter:+'),
      w('w5', 'ammeter:-', 'source:-'),
      w('w6', 'voltmeter:+', 'r1:a'),
      w('w7', 'voltmeter:-', 'r1:b'),
    ];
    const s = solve(parts, wires, { emf: 4.5, internalR: 0.75, r: { r1: 4, r2: 6 } });
    expect(voltmeterSeriesTarget(s)).toBe('r1');
    expect(s.voltmeter).toBeGreaterThan(0);
  });
});

describe('VIII-6: параллельное соединение', () => {
  it('I = I1 + I2', () => {
    const e = expectParallel();
    expect(parallelSumOk(e.I1, e.I2, e.I)).toBe(true);
  });

  it('ветвь амперметра определяется', () => {
    const parts = [
      { id: 'source' as const, x: 0, y: 0 },
      { id: 'r1' as const, x: 0, y: 0 },
      { id: 'r2' as const, x: 0, y: 0 },
      { id: 'ammeter' as const, x: 0, y: 0 },
      { id: 'voltmeter' as const, x: 0, y: 0 },
      { id: 'key' as const, x: 0, y: 0, closed: true },
      { id: 'junctionA' as const, x: 0, y: 0 },
      { id: 'junctionB' as const, x: 0, y: 0 },
    ];
    const wires = [
      w('w1', 'source:-', 'ammeter:+'),
      w('w2', 'ammeter:-', 'junctionA:1'),
      w('w3', 'junctionA:2', 'r1:a'),
      w('w4', 'r1:b', 'junctionB:1'),
      w('w5', 'junctionA:3', 'r2:a'),
      w('w6', 'r2:b', 'junctionB:2'),
      w('w7', 'junctionB:3', 'key:a'),
      w('w8', 'key:b', 'source:+'),
    ];
    const circuit = { emf: 4.5, internalR: 0.75, r: { r1: 6, r2: 3 } };
    expect(ammeterParallelBranch(solve(parts, wires, circuit))).toBe('main');
  });
});

describe('вольтметр на резисторе VIII-4', () => {
  it('распознаёт параллельное включение', () => {
    const parts = [
      { id: 'resistor' as const, x: 0, y: 0 },
      { id: 'voltmeter' as const, x: 0, y: 0 },
    ];
    const wires = [w('w1', 'voltmeter:+', 'resistor:a'), w('w2', 'voltmeter:-', 'resistor:b')];
    expect(voltmeterOnResistor(solve(parts, wires))).toBe(true);
  });
});
const parts5 = (closed = true): Placed[] => [
  { id: 'source', x: 0, y: 0 },
  { id: 'r1', x: 0, y: 0 },
  { id: 'r2', x: 0, y: 0 },
  { id: 'ammeter', x: 0, y: 0 },
  { id: 'voltmeter', x: 0, y: 0 },
  { id: 'key', x: 0, y: 0, closed },
];
const circuit5 = { emf: 4.5, internalR: 0.75, r: { r1: 4, r2: 6 } };
const loop5 = [
  w('s1', 'source:+', 'key:b'),
  w('s2', 'key:a', 'r1:a'),
  w('s3', 'r1:b', 'r2:a'),
  w('s4', 'r2:b', 'ammeter:+'),
  w('s5', 'ammeter:-', 'source:-'),
];
const volt5 = (where: 'r1' | 'r2' | 'both' | 'source'): Wire[] => {
  if (where === 'r1') return [w('v1', 'voltmeter:+', 'r1:a'), w('v2', 'voltmeter:-', 'r1:b')];
  if (where === 'r2') return [w('v1', 'voltmeter:+', 'r2:a'), w('v2', 'voltmeter:-', 'r2:b')];
  if (where === 'both') return [w('v1', 'voltmeter:+', 'r1:a'), w('v2', 'voltmeter:-', 'r2:b')];
  return [w('v1', 'voltmeter:+', 'source:+'), w('v2', 'voltmeter:-', 'source:-')];
};
const limits5 = { ammeterMax: 1, voltmeterMax: 6, circuit: circuit5, labId: 'viii-5' };
const limits6 = { ammeterMax: 3, circuit: { emf: 4.5, internalR: 0.75, r: { r1: 6, r2: 3 } }, labId: 'viii-6' };

const parts6 = (closed = true): Placed[] => [
  { id: 'source', x: 0, y: 0 },
  { id: 'r1', x: 0, y: 0 },
  { id: 'r2', x: 0, y: 0 },
  { id: 'ammeter', x: 0, y: 0 },
  { id: 'voltmeter', x: 0, y: 0 },
  { id: 'key', x: 0, y: 0, closed },
  { id: 'junctionA', x: 0, y: 0 },
  { id: 'junctionB', x: 0, y: 0 },
];
const circuit6 = { emf: 4.5, internalR: 0.75, r: { r1: 6, r2: 3 } };
const base6 = [
  w('b1', 'junctionA:2', 'r1:a'),
  w('b2', 'r1:b', 'junctionB:1'),
  w('b3', 'junctionA:3', 'r2:a'),
  w('b4', 'r2:b', 'junctionB:2'),
  w('b5', 'junctionB:3', 'key:a'),
  w('b6', 'key:b', 'source:+'),
  w('b7', 'voltmeter:+', 'junctionB:4'),
  w('b8', 'voltmeter:-', 'junctionA:4'),
];
const main6 = [w('m1', 'source:-', 'ammeter:-'), w('m2', 'ammeter:+', 'junctionA:1'), ...base6];
const branch6 = (which: 'r1' | 'r2'): Wire[] => {
  if (which === 'r1') {
    return [w('m1', 'source:-', 'junctionA:1'), w('a1', 'junctionA:2', 'ammeter:-'), w('a2', 'ammeter:+', 'r1:a'), ...base6.slice(1)];
  }
  return [w('m1', 'source:-', 'junctionA:1'), ...base6.slice(0, 2), w('a1', 'junctionA:3', 'ammeter:-'), w('a2', 'ammeter:+', 'r2:a'), ...base6.slice(3)];
};
const clean = (rs: { value: number }[]) => {
  for (const r of rs) {
    expect(Number.isFinite(r.value)).toBe(true);
    expect(Object.is(r.value, -0)).toBe(false);
    expect(r.value).toBeGreaterThan(0);
  }
};

describe('VIII-5: физически верные отсчёты', () => {
  it('вольтметр параллельно R₁ даёт U₁ из цепи, а не из константы', () => {
    const wires = [...loop5, ...volt5('r1')];
    const s = solve(parts5(), wires, circuit5);
    const rs = readVIII5(parts5(), wires, circuit5);
    clean(rs);
    const I = rs.find((r) => r.key === 'I')!;
    const U1 = rs.find((r) => r.key === 'U1')!;
    expect(I.value).toBeCloseTo(s.ammeter!, 6);
    expect(U1.value).toBeCloseTo(s.voltmeter!, 6);
    expect(I.value).toBeGreaterThan(0.35);
    expect(I.value).toBeLessThan(0.5);
    expect(U1.value).toBeGreaterThan(1.5);
    expect(U1.value).toBeLessThan(1.8);
    expect(U1.value).toBeCloseTo(I.value * 4, 1);
    expect(rs.some((r) => r.key === 'U2' || r.key === 'U')).toBe(false);
  });

  it('R₂ и оба резистора дают свои отсчёты, U = U₁ + U₂', () => {
    const r2 = readVIII5(parts5(), [...loop5, ...volt5('r2')], circuit5);
    const both = readVIII5(parts5(), [...loop5, ...volt5('both')], circuit5);
    clean(r2);
    clean(both);
    const u2 = r2.find((r) => r.key === 'U2')!;
    const u = both.find((r) => r.key === 'U')!;
    expect(r2.some((r) => r.key === 'U1')).toBe(false);
    expect(both.some((r) => r.key === 'U1' || r.key === 'U2')).toBe(false);
    expect(u2.value).toBeGreaterThan(2.2);
    expect(u2.value).toBeLessThan(2.7);
    expect(u.value).toBeGreaterThan(u2.value);
  });

  it('отсчёт меняется с ЭДС цепи', () => {
    const wires = [...loop5, ...volt5('r1')];
    const low = readVIII5(parts5(), wires, circuit5);
    const high = readVIII5(parts5(), wires, { ...circuit5, emf: 9 });
    const iLow = low.find((r) => r.key === 'I')!.value;
    const iHigh = high.find((r) => r.key === 'I')!.value;
    const uLow = low.find((r) => r.key === 'U1')!.value;
    const uHigh = high.find((r) => r.key === 'U1')!.value;
    expect(iHigh / iLow).toBeCloseTo(2, 1);
    expect(uHigh / uLow).toBeCloseTo(2, 1);
  });

  it('предел шкалы отсекает то, что не влезает в выбранный диапазон', () => {
    const wires = [...loop5, ...volt5('r1')];
    const narrowI = readVIII5(parts5(), wires, circuit5, { ammeterMax: 0.2, voltmeterMax: 6 });
    const narrowU = readVIII5(parts5(), wires, circuit5, { ammeterMax: 1, voltmeterMax: 1 });
    expect(narrowI.some((r) => r.key === 'I')).toBe(false);
    expect(narrowI.some((r) => r.key === 'U1')).toBe(true);
    expect(narrowU.some((r) => r.key === 'I')).toBe(true);
    expect(narrowU.some((r) => r.key === 'U1')).toBe(false);
  });
});

describe('VIII-5: неверное включение приборов', () => {
  it('вольтметр в разрыве цепи: понятная ошибка и никаких отсчётов', () => {
    const wires = [
      w('s1', 'source:+', 'key:b'),
      w('s2', 'key:a', 'r1:a'),
      w('s3', 'r1:b', 'r2:a'),
      w('s4', 'r2:b', 'voltmeter:+'),
      w('s5', 'voltmeter:-', 'ammeter:+'),
      w('s6', 'ammeter:-', 'source:-'),
    ];
    const s = solve(parts5(), wires, circuit5);
    const finding = diagnose(parts5(), s, limits5);
    expect(finding).toBe('voltmeter-series');
    const msg = explain(finding!, parts5(), limits5);
    expect(msg.title.length).toBeGreaterThan(0);
    expect(msg.body).toContain('параллельно');
    expect(msg.body).toContain('Переставь');
    const rs = readingsFromVIII5(s, parts5());
    expect(rs).toEqual([]);
  });

  it('вольтметр на источнике вместо участка: ошибка «не на том участке»', () => {
    const wires = [...loop5, ...volt5('source')];
    const s = solve(parts5(), wires, circuit5);
    const finding = diagnose(parts5(), s, limits5);
    expect(finding).toBe('voltmeter-wrong-place');
    const msg = explain(finding!, parts5(), limits5);
    expect(msg.body).toContain('R₁');
    const rs = readingsFromVIII5(s, parts5());
    expect(rs.some((r) => r.key === 'U1' || r.key === 'U2' || r.key === 'U')).toBe(false);
    clean(rs);
  });

  it('амперметр параллельно R₁: ошибка последовательного включения даже без перегрузки', () => {
    const wires = [
      w('s1', 'source:+', 'key:b'),
      w('s2', 'key:a', 'r1:a'),
      w('s3', 'r1:b', 'r2:a'),
      w('s4', 'r2:b', 'source:-'),
      w('s5', 'ammeter:+', 'r1:a'),
      w('s6', 'ammeter:-', 'r1:b'),
    ];
    const s = solve(parts5(), wires, circuit5);
    expect(Math.abs(s.ammeter!)).toBeLessThanOrEqual(1);
    const finding = diagnose(parts5(), s, limits5);
    expect(finding).toBe('ammeter-parallel');
    const msg = explain(finding!, parts5(), limits5);
    expect(msg.body).toContain('последовательно');
    expect(msg.body).toContain('Переставь');
    expect(readingsFromVIII5(s, parts5())).toEqual([]);
  });

  it('страница-пример без данных не ломается', () => {
    expect(VIII_5.report!([]).ready).toBe(false);
  });
});

describe('VIII-6: физически верные отсчёты', () => {
  it('амперметр в главной ветви показывает ток из цепи', () => {
    const s = solve(parts6(), main6, circuit6);
    const rs = readVIII6(parts6(), main6, circuit6);
    clean(rs);
    expect(rs).toHaveLength(1);
    expect(rs[0].key).toBe('I');
    expect(rs[0].trial).toBe('amm:main');
    expect(rs[0].value).toBeCloseTo(s.ammeter!, 6);
    expect(rs[0].value).toBeCloseTo(4.5 / (0.75 + 2 + 0.02), 1);
    expect(diagnose(parts6(), s, limits6)).toBeNull();
  });

  it('амперметр последовательно в ветвях R₁ и R₂ даёт I₁ и I₂', () => {
    const r1 = readVIII6(parts6(), branch6('r1'), circuit6);
    const r2 = readVIII6(parts6(), branch6('r2'), circuit6);
    const main = readVIII6(parts6(), main6, circuit6);
    clean(r1);
    clean(r2);
    expect(r1).toEqual([expect.objectContaining({ key: 'I1', trial: 'amm:r1' })]);
    expect(r2).toEqual([expect.objectContaining({ key: 'I2', trial: 'amm:r2' })]);
    expect(r1[0].value + r2[0].value).toBeCloseTo(main[0].value, 1);
    expect(r1[0].value).toBeGreaterThan(0.3);
    expect(r2[0].value).toBeGreaterThan(0.6);
  });

  it('отсчёт зависит от ЭДС и предела шкалы', () => {
    const low = readVIII6(parts6(), main6, circuit6);
    const high = readVIII6(parts6(), main6, { ...circuit6, emf: 9 }, { ammeterMax: 10 });
    expect(high[0].value / low[0].value).toBeCloseTo(2, 1);
    expect(readVIII6(parts6(), main6, circuit6, { ammeterMax: 1 })).toEqual([]);
  });
});

describe('VIII-6: неверное включение приборов', () => {
  it('амперметр параллельно R₁: ошибка и никаких отсчётов', () => {
    const wires = [
      w('m1', 'source:-', 'junctionA:1'),
      w('b1', 'junctionA:2', 'r1:a'),
      w('b2', 'r1:b', 'junctionB:1'),
      w('b3', 'junctionA:3', 'r2:a'),
      w('b4', 'r2:b', 'junctionB:2'),
      w('b5', 'junctionB:3', 'key:a'),
      w('b6', 'key:b', 'source:+'),
      w('b7', 'voltmeter:+', 'junctionB:4'),
      w('b8', 'voltmeter:-', 'junctionA:4'),
      w('a1', 'ammeter:+', 'r1:b'),
      w('a2', 'ammeter:-', 'r1:a'),
    ];
    const s = solve(parts6(), wires, circuit6);
    const finding = diagnose(parts6(), s, limits6);
    expect(finding).toBe('ammeter-parallel');
    const msg = explain(finding!, parts6(), limits6);
    expect(msg.body).toContain('последовательно');
    expect(msg.body).toContain('Переставь');
    expect(readingsFromVIII6(s, parts6())).toEqual([]);
  });

  it('вольтметр на источнике вместо колодок A и B: ошибка с подсказкой', () => {
    const wires = [...main6.slice(0, 2), ...base6.slice(0, -2), w('v1', 'voltmeter:+', 'source:+'), w('v2', 'voltmeter:-', 'source:-')];
    const s = solve(parts6(), wires, circuit6);
    const finding = diagnose(parts6(), s, limits6);
    expect(finding).toBe('voltmeter-wrong-place');
    const msg = explain(finding!, parts6(), limits6);
    expect(msg.body).toContain('колодкам A и B');
  });

  it('страница-пример без данных не ломается', () => {
    expect(VIII_6.report!([]).ready).toBe(false);
  });
});

describe('типичные ошибки на странице-примере', () => {
  it('VIII-5: записал U₁ вместо общего U — строка не сходится с прибором', () => {
    const e = expectSeries();
    const rs = [
      { key: 'I', value: e.I },
      { key: 'U1', value: e.U1 },
      { key: 'U2', value: e.U2 },
      { key: 'U', value: e.U },
    ];
    const good = samplePage(VIII_5.notebook, rs)!;
    expect(checkPage(VIII_5.notebook, good, rs).every((i) => i.ok)).toBe(true);
    const bad = samplePage(VIII_5.notebook, rs, VIII_5.slip)!;
    expect(bad.rows[0].values.U).toBeCloseTo(e.U1, 1);
    expect(checkPage(VIII_5.notebook, bad, rs).some((i) => !i.ok)).toBe(true);
  });

  it('VIII-6: записал ток ветви вместо главного — строка не сходится с прибором', () => {
    const e = expectParallel();
    const rs = [
      { key: 'I1', value: e.I1 },
      { key: 'I2', value: e.I2 },
      { key: 'I', value: e.I },
    ];
    const good = samplePage(VIII_6.notebook, rs)!;
    expect(checkPage(VIII_6.notebook, good, rs).every((i) => i.ok)).toBe(true);
    const bad = samplePage(VIII_6.notebook, rs, VIII_6.slip)!;
    expect(checkPage(VIII_6.notebook, bad, rs).some((i) => !i.ok)).toBe(true);
  });
});
