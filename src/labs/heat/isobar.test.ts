import { describe, expect, it } from 'vitest';
import { checkPage, samplePage, upsert } from '../notebook';
import type { Reading } from '../types';
import { ISOBAR, X_2, checkVolume, ratio, ratiosAgree, volumeAt } from './isobar';

const run = (temps: number[]) =>
  temps.reduce<Reading[]>((acc, t) => {
    const trial = `t=${t}`;
    return upsert(upsert(acc, { key: 't', value: t, trial }), { key: 'V', value: volumeAt(t), trial });
  }, []);

describe('X-2: изобарный процесс', () => {
  it('объём растёт с температурой', () => {
    expect(volumeAt(20)).toBeCloseTo(20, 6);
    expect(volumeAt(80)).toBeCloseTo((20 * 353) / 293, 6);
  });

  it('отношение V/T одно и то же', () => {
    const values = [20, 25, 30].map((t) => ratio(volumeAt(t), t));
    expect(ratiosAgree(values)).toBe(true);
    expect(ratiosAgree([ratio(20, 20), ratio(30, 80)])).toBe(false);
    expect(ratio(volumeAt(20), 20)).toBeCloseTo(0.0683, 3);
  });

  it('проверяет чтение объёма', () => {
    expect(checkVolume(volumeAt(50), 50).ok).toBe(true);
    expect(checkVolume(volumeAt(50) + ISOBAR.tol + 0.2, 50).ok).toBe(false);
  });

  it('честная страница держит V/T', () => {
    const rs = run([20, 40, 60, 80]);
    const page = samplePage(X_2.notebook, rs)!;
    expect(page.rows.length).toBeGreaterThanOrEqual(3);
    expect(page.result).toBeGreaterThan(0.067);
    expect(page.result).toBeLessThan(0.07);
    expect(checkPage(X_2.notebook, page, rs).every((i) => i.ok)).toBe(true);
  });

  it('деление на градусы Цельсия вместо кельвинов ловится', () => {
    const rs = run([20, 40, 60, 80]);
    const page = samplePage(X_2.notebook, rs, X_2.slip)!;
    const items = checkPage(X_2.notebook, page, rs);
    expect(items.some((i) => !i.ok)).toBe(true);
  });
});
