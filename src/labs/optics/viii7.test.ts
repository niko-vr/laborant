import { describe, expect, it } from 'vitest';
import { checkPage, samplePage, upsert } from '../notebook';
import type { Reading } from '../types';
import { LENS_VIII, focalFrom, imageDistance, powerDioptre, sharp } from './viii7.physics';
import { VIII_7 } from './viii7';

const row = (d: number, dp: number): Reading[] => {
  const trial = `d=${d}`;
  return upsert(upsert([], { key: 'd', value: d, trial }), { key: 'dp', value: dp, trial });
};

describe('VIII-7 lens bench', () => {
  it('physics: d=30 gives d′=15 and f=10', () => {
    expect(imageDistance(30)).toBeCloseTo(15, 9);
    expect(focalFrom(30, 15)).toBeCloseTo(10, 9);
    expect(powerDioptre(10)).toBeCloseTo(10, 9);
    expect(sharp(30, 15)).toBe(true);
    expect(sharp(30, 20)).toBe(false);
  });

  it('honest page passes', () => {
    const rs = [...row(30, 15), ...row(20, 20)];
    const page = samplePage(VIII_7.notebook, rs)!;
    expect(page.result).toBeCloseTo(LENS_VIII.f, 1);
    expect(checkPage(VIII_7.notebook, page, rs).every((i) => i.ok)).toBe(true);
  });

  it('slip with blurred screen is caught', () => {
    const rs = [...row(30, 15), ...row(30, 23)];
    const page = samplePage(VIII_7.notebook, rs, VIII_7.slip)!;
    const items = checkPage(VIII_7.notebook, page, rs);
    expect(items.some((i) => !i.ok)).toBe(true);
  });
});