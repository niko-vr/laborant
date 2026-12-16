import { describe, expect, it } from 'vitest';
import { checkPage, samplePage, upsert } from '../notebook';
import type { Reading } from '../types';
import { G, GRAVITY, MAX_CM, MIN_CM, TURNS, gravityFrom, periodAt } from './gravity';

const lengths = [0.3, 0.6, 0.9];

const run = () =>
  lengths.reduce<Reading[]>((acc, l) => {
    const trial = `l=${l.toFixed(2)}`;
    const t = periodAt(l) * TURNS;
    return upsert(upsert(acc, { key: 'l', value: l, trial }), { key: 't', value: t, trial });
  }, []);

describe('XI-2 ускорение свободного падения', () => {
  it('период растёт с длиной, g возвращается формулой', () => {
    expect(periodAt(0.2)).toBeLessThan(periodAt(0.5));
    expect(periodAt(0.5)).toBeLessThan(periodAt(1));
    for (const l of [MIN_CM / 100, 0.5, MAX_CM / 100]) {
      expect(gravityFrom(l, periodAt(l))).toBeCloseTo(G, 6);
    }
  });

  it('честная страница даёт g ≈ 9,81', () => {
    const rs = run();
    const page = samplePage(GRAVITY.notebook, rs)!;
    expect(page.rows).toHaveLength(3);
    expect(page.result).toBeGreaterThan(9.6);
    expect(page.result).toBeLessThan(10);
    expect(checkPage(GRAVITY.notebook, page, rs).every((i) => i.ok)).toBe(true);
  });

  it('забытый квадрат периода в последней строке ловится', () => {
    const rs = run();
    const page = samplePage(GRAVITY.notebook, rs, GRAVITY.slip)!;
    const items = checkPage(GRAVITY.notebook, page, rs);
    expect(items[0].ok && items[1].ok).toBe(true);
    expect(items[2].ok).toBe(false);
    expect(items[2].text).toContain('9{,}81');
  });
});
