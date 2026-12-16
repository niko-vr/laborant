import { describe, expect, it } from 'vitest';
import { checkPage, samplePage, upsert } from '../notebook';
import type { Reading } from '../types';
import { ACCELERATION } from './acceleration';
import { INCLINE, accelFrom, accelerationOf, allRuns, mean, pathAt, timeCheck, timeFor, timeShown } from './acceleration.physics';

const run = (distances: number[]) =>
  distances.reduce<Reading[]>((acc, s) => {
    const trial = `s=${s.toFixed(1)}`;
    return upsert(upsert(acc, { key: 's', value: s, trial }), { key: 't', value: timeShown(s), trial });
  }, []);

describe('IX-2 ускорение на наклонном желобе', () => {
  it('ускорение при 14° равно g sin α', () => {
    expect(accelerationOf()).toBeCloseTo(9.81 * Math.sin((14 * Math.PI) / 180), 6);
    expect(accelerationOf()).toBeCloseTo(2.373, 3);
  });

  it('время пути 1,2 м равно 1,01 с', () => {
    expect(timeFor(1.2)).toBeCloseTo(1.006, 3);
    expect(timeFor(0.6)).toBeCloseTo(0.711, 3);
  });

  it('путь и время согласованы', () => {
    expect(pathAt(timeFor(0.9))).toBeCloseTo(0.9, 6);
  });

  it('a = 2s / t² даёт около 2,37 м/с²', () => {
    expect(accelFrom(1.2, 1.006)).toBeCloseTo(2.372, 2);
  });

  it('ранняя остановка секундомера завышает ускорение', () => {
    const early = accelFrom(1.2, 0.8);
    expect(early).toBeGreaterThan(accelerationOf() + INCLINE.accelTolerance);
    expect(early).toBeCloseTo(3.75, 2);
  });

  it('сверка времени: 1,01 с при показании 1,006 с проходит, 0,90 с — нет', () => {
    expect(timeCheck(1.01, 1.006).ok).toBe(true);
    const bad = timeCheck(0.9, 1.006);
    expect(bad.ok).toBe(false);
    expect(bad.error).toContain('1,01');
  });

  it('три опыта засчитываются только при трёх разных путях', () => {
    expect(allRuns([{ key: 't:0.6', value: 0.71 }, { key: 't:0.9', value: 0.87 }])).toBe(false);
    expect(
      allRuns([
        { key: 't:0.6', value: 0.71 },
        { key: 't:0.9', value: 0.87 },
        { key: 't:1.2', value: 1.01 },
      ]),
    ).toBe(true);
  });

  it('среднее трёх ускорений', () => {
    expect(mean([2.35, 2.38, 2.37])).toBeCloseTo(2.3667, 3);
  });

  it('честная страница даёт одно и то же ускорение', () => {
    const rs = run(INCLINE.distances);
    const page = samplePage(ACCELERATION.notebook, rs)!;
    const as = page.rows.map((r) => r.values.a);
    expect(Math.max(...as) - Math.min(...as)).toBeLessThan(0.05);
    expect(checkPage(ACCELERATION.notebook, page, rs).every((i) => i.ok)).toBe(true);
  });

  it('забытая двойка в a = 2s/t² ловится', () => {
    const rs = run(INCLINE.distances);
    const page = samplePage(ACCELERATION.notebook, rs, ACCELERATION.slip)!;
    const items = checkPage(ACCELERATION.notebook, page, rs);
    expect(items[2].ok).toBe(false);
    expect(items[0].ok && items[1].ok).toBe(true);
  });
});
