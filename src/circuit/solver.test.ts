import { describe, expect, it } from 'vitest';
import { diagnose } from './diagnose';
import { ammeterPlacement, solve, type End, type Placed, type Wire } from './solver';

const all = (closed = true): Placed[] => [
  { id: 'source', x: 0, y: 0 },
  { id: 'lamp', x: 0, y: 0 },
  { id: 'key', x: 0, y: 0, closed },
  { id: 'ammeter', x: 0, y: 0 },
];

let n = 0;
const w = (a: string, b: string): Wire => {
  const end = (s: string): End => {
    const [part, term] = s.split(':');
    return { part: part as End['part'], term };
  };
  n += 1;
  return { id: `w${n}`, a: end(a), b: end(b) };
};

const series = [
  w('source:+', 'key:a'),
  w('key:b', 'ammeter:+'),
  w('ammeter:-', 'lamp:a'),
  w('lamp:b', 'source:-'),
];

describe('solve', () => {
  it('series circuit gives the same current in the ammeter and the lamp', () => {
    const s = solve(all(), series);
    expect(s.ammeter).toBeCloseTo(4.5 / (18 + 0.75 + 0.02 + 0.001), 4);
    expect(s.lamp).toBeCloseTo(s.ammeter!, 6);
    expect(s.ammeter).toBeCloseTo(0.24, 2);
    expect(diagnose(all(), s)).toBeNull();
  });

  it('open key gives zero', () => {
    const s = solve(all(false), series);
    expect(s.ammeter).toBe(0);
    expect(s.lamp).toBe(0);
  });

  it('reversed ammeter reads negative and is explained', () => {
    const wires = [w('source:+', 'key:a'), w('key:b', 'ammeter:-'), w('ammeter:+', 'lamp:a'), w('lamp:b', 'source:-')];
    const s = solve(all(), wires);
    expect(s.ammeter).toBeCloseTo(-0.24, 2);
    expect(diagnose(all(), s)).toBe('ammeter-reversed');
  });

  it('ammeter in parallel with the lamp shorts it', () => {
    const wires = [
      w('source:+', 'key:a'),
      w('key:b', 'lamp:a'),
      w('lamp:b', 'source:-'),
      w('ammeter:+', 'lamp:a'),
      w('ammeter:-', 'lamp:b'),
    ];
    const s = solve(all(), wires);
    expect(Math.abs(s.lamp!)).toBeLessThan(0.01);
    expect(s.ammeter!).toBeGreaterThan(0.6);
    expect(diagnose(all(), s)).toBe('ammeter-parallel');
  });

  it('wire across the source is a short circuit', () => {
    const wires = [...series, w('source:+', 'source:-')];
    const s = solve(all(), wires);
    expect(s.source).toBeGreaterThan(2);
    expect(diagnose(all(), s)).toBe('source-short');
  });

  it('every series wire carries the loop current from end a to end b', () => {
    const s = solve(all(), series);
    for (const wire of series) expect(s.wires.get(wire.id)).toBeCloseTo(s.ammeter!, 4);
    const dangling = w('lamp:a', 'key:a');
    const open = solve(all(false), [...series.slice(0, 3), dangling]);
    expect(open.wires.get(dangling.id)).toBe(0);
  });

  it('nothing connected means nothing flows', () => {
    const s = solve(all(), []);
    expect(s.ammeter).toBe(0);
    expect(s.source).toBe(0);
  });

  it('placement signature differs when the ammeter moves', () => {
    const other = [w('source:+', 'ammeter:+'), w('ammeter:-', 'key:a'), w('key:b', 'lamp:a'), w('lamp:b', 'source:-')];
    const a = ammeterPlacement(all(), solve(all(), series));
    const b = ammeterPlacement(all(), solve(all(), other));
    expect(a).not.toBe(b);
    expect(solve(all(), other).ammeter).toBeCloseTo(0.24, 2);
  });
});
