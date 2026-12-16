import { describe, expect, it } from 'vitest';
import { checkPage, samplePage } from '../notebook';
import { ERRORS } from './errors';
import { MEASURES, absoluteError, relativeError } from './errors.physics';

const length = MEASURES[0];
const volume = MEASURES[1];
const time = MEASURES[2];
const temp = MEASURES[3];

const run = () => MEASURES.flatMap((m) => [
  { key: 'C', value: m.division, trial: m.trial },
  { key: 'x', value: m.value, trial: m.trial },
]);

describe('IX-1 погрешности', () => {
  it('абсолютная погрешность — половина цены деления', () => {
    expect(absoluteError(0.1)).toBeCloseTo(0.05, 9);
    expect(absoluteError(4)).toBe(2);
    expect(absoluteError(0.02)).toBeCloseTo(0.01, 9);
    expect(absoluteError(1)).toBe(0.5);
  });

  it('относительные погрешности четырёх приборов', () => {
    expect(relativeError(length.division, length.value)).toBeCloseTo(0.4065, 3);
    expect(relativeError(volume.division, volume.value)).toBeCloseTo(3.125, 3);
    expect(relativeError(time.division, time.value)).toBeCloseTo(0.4464, 3);
    expect(relativeError(temp.division, temp.value)).toBeCloseTo(2.0833, 3);
  });

  it('самое грубое — объём, честная страница сходится', () => {
    const rs = run();
    const page = samplePage(ERRORS.notebook, rs)!;
    expect(page.rows).toHaveLength(4);
    expect(page.result).toBeCloseTo(3.13, 2);
    expect(page.rows[1].values.e).toBeGreaterThan(page.rows[0].values.e);
    expect(checkPage(ERRORS.notebook, page, rs).every((i) => i.ok)).toBe(true);
  });

  it('погрешность во всю цену деления не проходит', () => {
    const rs = run();
    const page = samplePage(ERRORS.notebook, rs, ERRORS.slip)!;
    const items = checkPage(ERRORS.notebook, page, rs);
    expect(items[1].ok).toBe(false);
    expect(items[1].text).toContain('3{,}13');
    expect(items[0].ok && items[2].ok && items[3].ok).toBe(true);
    expect(items[items.length - 1].ok).toBe(false);
  });
});
