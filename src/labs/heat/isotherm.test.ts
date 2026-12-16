import { describe, expect, it } from 'vitest';
import { checkPage, samplePage, upsert } from '../notebook';
import type { Reading } from '../types';
import { ISOTHERM, X_1, checkPressure, pressureAt, product, productsAgree } from './isotherm';

const run = (volumes: number[]) =>
  volumes.reduce<Reading[]>((acc, v) => {
    const trial = `V=${v}`;
    return upsert(upsert(upsert(acc, { key: 'V', value: v, trial }), { key: 'p', value: pressureAt(v), trial }), {
      key: 'T',
      value: ISOTHERM.tC,
      trial,
    });
  }, []);

describe('X-1: изотермический процесс', () => {
  it('давление падает с ростом объёма', () => {
    expect(pressureAt(50)).toBeCloseTo(100, 6);
    expect(pressureAt(25)).toBeCloseTo(200, 6);
    expect(pressureAt(60)).toBeCloseTo(83.33, 2);
  });

  it('произведение pV одно и то же', () => {
    expect(product(100, 50)).toBeCloseTo(5, 6);
    expect(productsAgree([product(100, 50), product(200, 25), product(125, 40)])).toBe(true);
    expect(productsAgree([product(100, 50), product(140, 25)])).toBe(false);
  });

  it('проверяет чтение манометра в допуске деления', () => {
    expect(checkPressure(100, 50).ok).toBe(true);
    expect(checkPressure(100 + ISOTHERM.tol + 1, 50).ok).toBe(false);
    expect(checkPressure(Number.NaN, 50).ok).toBe(false);
  });

  it('честная страница даёт pV ≈ 5', () => {
    const rs = run([30, 40, 50]);
    const page = samplePage(X_1.notebook, rs)!;
    expect(page.result).toBeGreaterThan(4.9);
    expect(page.result).toBeLessThan(5.1);
    expect(checkPage(X_1.notebook, page, rs).every((i) => i.ok)).toBe(true);
  });

  it('давление от другого объёма ловится', () => {
    const rs = run([30, 40, 50]);
    const page = samplePage(X_1.notebook, rs, X_1.slip)!;
    const items = checkPage(X_1.notebook, page, rs);
    expect(items.some((i) => !i.ok)).toBe(true);
    expect(items[2].ok).toBe(false);
  });
});
