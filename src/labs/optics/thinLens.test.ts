import { describe, expect, it } from 'vitest';
import { checkPage, samplePage, upsert } from '../notebook';
import { THIN_LENS, focalFrom, focalsAgree, imageFor, powerFrom } from './thinLens.physics';
import { XI_6 } from './thinLens';

const row = (d: number) => {
  const dp = imageFor(d);
  const trial = `d=${d}`;
  return upsert(
    upsert([], { key: 'd', value: d, trial }),
    { key: 'dp', value: Math.round(dp * 10) / 10, trial },
  );
};

describe('XI-6 thin lens', () => {
  it('image distance and F', () => {
    expect(imageFor(30)).toBeCloseTo(30, 6);
    expect(focalFrom(30, 30)).toBeCloseTo(15, 6);
    expect(focalsAgree([20, 30, 45].map((d) => focalFrom(d, imageFor(d))!))).toBe(true);
    expect(powerFrom(15)).toBeCloseTo(6.67, 2);
  });

  it('honest page passes', () => {
    const rs = [...row(30), ...row(20)];
    const page = samplePage(XI_6.notebook, rs)!;
    expect(page.result).toBeCloseTo(THIN_LENS.f, 1);
    expect(checkPage(XI_6.notebook, page, rs).every((i) => i.ok)).toBe(true);
  });

  it('slip with defocused d′ fails', () => {
    const rs = [...row(30), ...row(20)];
    const page = samplePage(XI_6.notebook, rs, XI_6.slip)!;
    expect(checkPage(XI_6.notebook, page, rs).some((i) => !i.ok)).toBe(true);
  });
});