import { describe, expect, it } from 'vitest';
import { checkPage, samplePage } from '../notebook';
import type { Reading } from '../types';
import {
  DROP_N,
  MASS_G,
  SIGMA,
  SURFACE,
  TIP_MM,
  X_3A,
  checkForce,
  cmText,
  filmBroken,
  forceFor,
  mN,
  sigmaFrom,
  sigmaFromDrops,
  sigmasAgree,
} from './surface';

const rs: Reading[] = [
  { key: 'n', value: DROP_N },
  { key: 'm', value: MASS_G },
  { key: 'd', value: TIP_MM },
];

describe('X (повышенный): поверхностное натяжение', () => {
  it('сила отрыва растёт с шириной рамки', () => {
    expect(forceFor(0.04)).toBeCloseTo(0.0032, 6);
    expect(forceFor(0.06)).toBeCloseTo(0.0048, 6);
    expect(forceFor(0.1)).toBeCloseTo(0.008, 6);
  });

  it('плёнка тянет с двух сторон: σ = F/(2l)', () => {
    for (const l of [0.04, 0.06, 0.1]) {
      const sigma = sigmaFrom(forceFor(l), l);
      expect(sigma).not.toBeNull();
      expect(sigma!).toBeCloseTo(SURFACE.sigma, 9);
    }
    expect(sigmaFrom(forceFor(0.06), 0.06)!).toBeCloseTo(0.04, 6);
    expect(forceFor(0.06) / 0.06).toBeCloseTo(0.08, 6);
  });

  it('σ одинаково при разных ширинах рамки', () => {
    const values = [0.04, 0.06, 0.1].map((l) => sigmaFrom(forceFor(l), l)!);
    expect(sigmasAgree(values)).toBe(true);
    expect(sigmasAgree([0.04, 0.05, 0.04])).toBe(false);
  });

  it('ранний отсчёт отклоняется', () => {
    expect(checkForce(Number(mN(forceFor(0.06)).replace(',', '.')), 0.06).ok).toBe(true);
    expect(checkForce(3, 0.06).ok).toBe(false);
    expect(checkForce(Number.NaN, 0.06).ok).toBe(false);
  });

  it('плёнка рвётся только при полной тяге', () => {
    expect(filmBroken(0.9)).toBe(false);
    expect(filmBroken(1)).toBe(true);
    expect(cmText(0.06)).toBe('6');
  });

  it('двадцать капель с носика 8 мм дают σ = 0,040', () => {
    expect(sigmaFromDrops(MASS_G, TIP_MM, DROP_N)).toBeCloseTo(SIGMA, 6);
    expect(MASS_G).toBeGreaterThan(2);
    expect(MASS_G).toBeLessThan(2.1);
  });

  it('честная страница даёт 0,040 Н/м', () => {
    const page = samplePage(X_3A.notebook, rs)!;
    expect(page.result).toBeCloseTo(0.04, 3);
    expect(checkPage(X_3A.notebook, page, rs).every((i) => i.ok)).toBe(true);
  });

  it('недосчитанные капли ловятся', () => {
    const page = samplePage(X_3A.notebook, rs, X_3A.slip)!;
    const items = checkPage(X_3A.notebook, page, rs);
    expect(items[0].ok).toBe(false);
    expect(items[0].text).toContain('20');
  });
});
