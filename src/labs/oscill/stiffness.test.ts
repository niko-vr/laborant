import { describe, expect, it } from 'vitest';
import { checkPage, samplePage, upsert } from '../notebook';
import type { Reading } from '../types';
import { oscillationTime } from './oscillator';
import { K, LOAD, MAX_LOADS, STIFFNESS, TURNS, extensionM, omegaFor, periodFor, stiffnessFrom } from './stiffness';

const masses = [1, 2, 3].map((n) => n * LOAD);

const run = () =>
  masses.reduce<Reading[]>((acc, m) => {
    const trial = `m=${m.toFixed(1)}`;
    return upsert(upsert(acc, { key: 'm', value: m, trial }), { key: 't', value: periodFor(m) * TURNS, trial });
  }, []);

describe('XI-3 жёсткость пружины', () => {
  it('период растёт с массой, k возвращается формулой', () => {
    expect(periodFor(0.1)).toBeLessThan(periodFor(0.2));
    expect(periodFor(0.2)).toBeLessThan(periodFor(0.3));
    expect(MAX_LOADS).toBe(3);
    for (const m of masses) {
      expect(stiffnessFrom(m, periodFor(m))).toBeCloseTo(K, 6);
      expect(extensionM(m)).toBeCloseTo((m * 9.8) / K, 6);
    }
  });

  it('десять колебаний пружины длятся десять периодов', () => {
    const m = 0.2;
    const got = oscillationTime(10, omegaFor(m), 0.02, 'spring');
    expect(got.count).toBe(10);
    expect(got.time).toBeGreaterThan(10 * periodFor(m) * 0.99);
    expect(got.time).toBeLessThan(10 * periodFor(m) * 1.015);
    expect(got.x).toBeLessThan(0.02);
    expect(got.x).toBeGreaterThan(0.008);
  });

  it('честная страница даёт k ≈ 40 Н/м', () => {
    const rs = run();
    const page = samplePage(STIFFNESS.notebook, rs)!;
    expect(page.rows).toHaveLength(3);
    expect(page.result).toBeGreaterThan(38);
    expect(page.result).toBeLessThan(42);
    expect(checkPage(STIFFNESS.notebook, page, rs).every((i) => i.ok)).toBe(true);
  });

  it('забытый квадрат периода в последней строке ловится', () => {
    const rs = run();
    const page = samplePage(STIFFNESS.notebook, rs, STIFFNESS.slip)!;
    const items = checkPage(STIFFNESS.notebook, page, rs);
    expect(items[0].ok && items[1].ok).toBe(true);
    expect(items[2].ok).toBe(false);
    expect(items[2].text).toContain('40');
  });
});
