import { describe, expect, it } from 'vitest';
import { checkPage, samplePage, upsert } from '../notebook';
import { WAVELENGTH, lambdaFrom, lambdasAgree, xAt } from './wavelength.physics';
import { XI_4 } from './wavelength';

const trial = (k: number, L: number, x: number) =>
  upsert(
    upsert(upsert([], { key: 'k', value: k, trial: `k=${k},L=${L}` }), { key: 'L', value: L, trial: `k=${k},L=${L}` }),
    { key: 'x', value: x, trial: `k=${k},L=${L}` },
  );

describe('XI-4 wavelength', () => {
  it('x grows with order and L', () => {
    expect(xAt(1, 1)).toBeCloseTo(0.065, 6);
    expect(xAt(2, 1)).toBeGreaterThan(xAt(1, 1));
    expect(xAt(1, 2)).toBeGreaterThan(xAt(1, 1));
  });

  it('honest page passes with λ≈650 нм', () => {
    const rs = [
      ...trial(1, 1, xAt(1, 1) * 100),
      ...trial(2, 1, xAt(2, 1) * 100),
    ];
    const vals = [WAVELENGTH.lambda, lambdaFrom(2, 1, xAt(2, 1))!];
    expect(lambdasAgree(vals)).toBe(true);
    const page = samplePage(XI_4.notebook, rs)!;
    expect(page.result).toBeGreaterThan(620);
    expect(page.result).toBeLessThan(680);
    expect(checkPage(XI_4.notebook, page, rs).every((i) => i.ok)).toBe(true);
  });

  it('slip with wrong x fails', () => {
    const rs = [...trial(1, 1, xAt(1, 1) * 100), ...trial(2, 1, xAt(2, 1) * 100)];
    const page = samplePage(XI_4.notebook, rs, XI_4.slip)!;
    expect(checkPage(XI_4.notebook, page, rs).some((i) => !i.ok)).toBe(true);
  });
});