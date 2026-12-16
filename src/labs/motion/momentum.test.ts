import { describe, expect, it } from 'vitest';
import { checkPage, samplePage, upsert } from '../notebook';
import type { Reading } from '../types';
import { MOMENTUM_LAB } from './momentum';
import { CART_MASSES, SEGMENT, V1, afterSpeed, massOf, momentum, pText, speedFromTime, tapeLength, timeFor, timesShown } from './momentum.physics';

const PAIRS: [number, number][] = [
  [0.1, 0.15],
  [0.1, 0.2],
  [0.15, 0.2],
];

const run = (pairs: [number, number][]) =>
  pairs.reduce<Reading[]>((acc, [m1, m2]) => {
    const trial = `m=${m1.toFixed(2)}+${m2.toFixed(2)}`;
    const { t1, t2 } = timesShown(m1, m2);
    return [acc, { key: 'm1', value: m1 }, { key: 'm2', value: m2 }, { key: 't1', value: t1 }, { key: 't2', value: t2 }].reduce<Reading[]>(
      (list, r) => ('key' in r ? upsert(list, { ...r, trial }) : list),
      acc,
    );
  }, []);

describe('IX-11 сохранение импульса', () => {
  it('скорость после сцепления', () => {
    expect(afterSpeed(0.1, 0.15, 0.5)).toBeCloseTo(0.2, 6);
  });

  it('импульс до и после удара совпадает', () => {
    const p1 = momentum(0.1, 0.5);
    const p2 = momentum(0.25, 0.2);
    expect(p1).toBeCloseTo(0.05, 6);
    expect(p2).toBeCloseTo(0.05, 6);
    expect(pText(p1)).toBe('0,050 кг·м/с');
  });

  it('скорость по времени на участке', () => {
    expect(speedFromTime(SEGMENT, 1)).toBeCloseTo(0.5, 6);
    expect(speedFromTime(SEGMENT, 2.5)).toBeCloseTo(0.2, 6);
    expect(timeFor(SEGMENT, 0.5)).toBeCloseTo(1, 6);
  });

  it('сдвинутая лента даёт неверную скорость', () => {
    const wrong = speedFromTime(tapeLength({ tape: 1 }), 2.5);
    expect(wrong).toBeCloseTo(0.26, 6);
    expect(momentum(0.25, wrong ?? 0)).toBeCloseTo(0.065, 6);
    expect(momentum(0.25, wrong ?? 0)).not.toBeCloseTo(0.05, 3);
  });

  it('массы шариков из набора', () => {
    expect(massOf({}, 'm1')).toBe(CART_MASSES[0]);
    expect(massOf({ m2: 2 }, 'm2')).toBe(0.2);
    expect(V1).toBe(0.5);
  });

  it('честная страница сохраняет импульс', () => {
    const rs = run(PAIRS);
    const page = samplePage(MOMENTUM_LAB.notebook, rs)!;
    expect(page.result).toBeGreaterThan(0.97);
    expect(page.result).toBeLessThan(1.03);
    expect(checkPage(MOMENTUM_LAB.notebook, page, rs).every((i) => i.ok)).toBe(true);
  });

  it('участок 0,65 м вместо 0,50 м ловится', () => {
    const rs = run(PAIRS);
    const page = samplePage(MOMENTUM_LAB.notebook, rs, MOMENTUM_LAB.slip)!;
    const items = checkPage(MOMENTUM_LAB.notebook, page, rs);
    expect(items[2].ok).toBe(false);
    expect(items[0].ok && items[1].ok).toBe(true);
  });
});
