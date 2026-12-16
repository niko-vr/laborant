import { describe, expect, it } from 'vitest';
import { diagnose } from '../circuit/diagnose';
import { solve, type End, type Placed, type Wire } from '../circuit/solver';
import { checkEmf, EMPTY_EMF, recordEmf, samplePage } from './emf';

const circuit = { emf: 4.5, internalR: 0.5 };
const limits = { ammeterMax: 1, circuit };
const parts = (closed: boolean, pos = 0.5): Placed[] => [
  { id: 'source', x: 0, y: 0 },
  { id: 'key', x: 0, y: 0, closed },
  { id: 'ammeter', x: 0, y: 0 },
  { id: 'voltmeter', x: 0, y: 0 },
  { id: 'rheostat', x: 0, y: 0, pos },
];
let n = 0;
const w = (a: string, b: string): Wire => {
  const end = (s: string): End => ({ part: s.split(':')[0] as End['part'], term: s.split(':')[1] });
  n += 1;
  return { id: `w${n}`, a: end(a), b: end(b) };
};
const wires = [
  w('source:+', 'key:a'),
  w('key:b', 'ammeter:+'),
  w('ammeter:-', 'rheostat:a'),
  w('rheostat:b', 'source:-'),
  w('voltmeter:+', 'source:+'),
  w('voltmeter:-', 'source:-'),
];

describe('X № 4 circuit', () => {
  it('open key: the voltmeter on the source shows the EMF', () => {
    const s = solve(parts(false), wires, circuit);
    expect(s.voltmeter).toBeCloseTo(4.5, 3);
    expect(s.ammeter).toBe(0);
    expect(diagnose(parts(false), s, limits)).toBeNull();
    expect(recordEmf(EMPTY_EMF, s, parts(false), 1).e).toBeCloseTo(4.5, 3);
  });

  it('closed key with 5 and 10 Ohm gives U = E − Ir with r = 0.5', () => {
    for (const pos of [0.5, 1]) {
      const s = solve(parts(true, pos), wires, circuit);
      const R = pos * 10;
      expect(s.ammeter).toBeCloseTo(4.5 / (R + 0.5 + 0.02), 2);
      expect((4.5 - s.voltmeter!) / s.ammeter!).toBeCloseTo(0.5, 2);
      expect(diagnose(parts(true, pos), s, limits)).toBeNull();
    }
  });

  it('slider near zero overloads the ammeter', () => {
    const s = solve(parts(true, 0.05), wires, circuit);
    expect(diagnose(parts(true, 0.05), s, limits)).toBe('ammeter-overload');
  });

  it('voltmeter in series instead of the rheostat stops the current', () => {
    const series = [w('source:+', 'key:a'), w('key:b', 'ammeter:+'), w('ammeter:-', 'voltmeter:+'), w('voltmeter:-', 'source:-')];
    const s = solve(parts(true), series, circuit);
    expect(Math.abs(s.ammeter!)).toBeLessThan(0.005);
    expect(diagnose(parts(true), s, limits)).toBe('voltmeter-series');
  });

  it('reversed voltmeter is explained', () => {
    const rev = [...wires.slice(0, 4), w('voltmeter:-', 'source:+'), w('voltmeter:+', 'source:-')];
    const s = solve(parts(true), rev, circuit);
    expect(diagnose(parts(true), s, limits)).toBe('voltmeter-reversed');
  });
});

describe('X № 4 notebook check', () => {
  const take = (closed: boolean, pos: number, rd = EMPTY_EMF) => recordEmf(rd, solve(parts(closed, pos), wires, circuit), parts(closed, pos), 1);

  it('the sample page from a full, honest run is all green', () => {
    const rd = take(true, 1, take(true, 0.5, take(false, 0.5)));
    const page = samplePage(rd)!;
    const items = checkEmf(page, rd);
    expect(items).toHaveLength(3);
    expect(items.every((i) => i.ok)).toBe(true);
    expect(items.map((i) => i.text).join(' ')).not.toMatch(/U\/I|по твоим же числам/);
  });

  it('flags r written as U/I in the second row and accepts the first', () => {
    const rd = take(true, 1, take(true, 0.5, take(false, 0.5)));
    const page = samplePage(rd)!;
    const row = page.rows[1];
    const slipped = { ...page, rows: [page.rows[0], { ...row, r: Math.round((row.U / row.I) * 10) / 10 }] };
    const items = checkEmf(slipped, rd);
    expect(items[0].ok).toBe(true);
    expect(items[1].ok).toBe(true);
    expect(items[2].ok).toBe(false);
    expect(items[2].text).toContain('U/I');
  });

  it('when EMF was never measured, the loaded voltage written as E is caught', () => {
    const rd = take(true, 1, take(true, 0.5));
    const items = checkEmf(samplePage(rd)!, rd);
    expect(items[0].ok).toBe(false);
    expect(items[0].text).toContain('не измерялась');
  });

  it('a single experiment is not enough', () => {
    const rd = take(true, 0.5, take(false, 0.5));
    const items = checkEmf(samplePage(rd)!, rd);
    expect(items.at(-1)!.text).toContain('только один');
  });
});
