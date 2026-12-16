import { describe, expect, it } from 'vitest';
import { compare, fmt } from './compare';

describe('compare', () => {
  const readings = [
    { placement: 'a', value: 0.2395 },
    { placement: 'b', value: 0.2395 },
  ];

  it('accepts a value within half a division and flags a misread one', () => {
    const v = compare([0.24, 0.3, 0.24], readings);
    expect(v.rows.map((r) => r.ok)).toEqual([true, false, true]);
    expect(v.rows[1].nearest).toBeCloseTo(0.24, 2);
    expect(v.conclusion.ok).toBe(true);
  });

  it('refuses the conclusion when the ammeter was used in one place only', () => {
    const v = compare([0.24], [readings[0]]);
    expect(v.rows[0].ok).toBe(true);
    expect(v.conclusion.ok).toBe(false);
  });

  it('flags every row when nothing was measured', () => {
    const v = compare([0.24], []);
    expect(v.rows[0].ok).toBe(false);
    expect(v.rows[0].nearest).toBeNull();
  });

  it('formats with a decimal comma', () => {
    expect(fmt(0.24)).toBe('0,24');
    expect(fmt(0.3)).toBe('0,3');
    expect(fmt(0.2395)).toBe('0,24');
    expect(fmt(0)).toBe('0');
  });
});
