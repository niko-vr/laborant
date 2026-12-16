import { describe, expect, it } from 'vitest';
import { checkPage, samplePage, upsert } from '../notebook';
import { REFRACTION, betaFor, indexFrom, indicesAgree } from './refraction.physics';
import { XI_5 } from './refraction';

const row = (alpha: number) => {
  const trial = `α=${alpha}`;
  const beta = betaFor(alpha);
  return upsert(
    upsert([], { key: 'alpha', value: alpha, trial }),
    { key: 'beta', value: Math.round(beta * 10) / 10, trial },
  );
};

describe('XI-5 refraction', () => {
  it('n≈1,5 for several angles', () => {
    expect(indicesAgree([20, 40, 60].map((a) => indexFrom(a, betaFor(a))!))).toBe(true);
  });

  it('honest page passes', () => {
    const rs = [...row(20), ...row(40), ...row(60)];
    const page = samplePage(XI_5.notebook, rs)!;
    expect(page.result).toBeCloseTo(REFRACTION.n, 2);
    expect(checkPage(XI_5.notebook, page, rs).every((i) => i.ok)).toBe(true);
  });

  it('slip writing β=α is caught', () => {
    const rs = [...row(20), ...row(40), ...row(60)];
    const page = samplePage(XI_5.notebook, rs, XI_5.slip)!;
    expect(checkPage(XI_5.notebook, page, rs).some((i) => !i.ok)).toBe(true);
  });
});