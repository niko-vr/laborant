import { describe, expect, it } from 'vitest';
import { checkPage, samplePage, upsert } from '../notebook';
import type { Reading } from '../types';
import { oscillationTime } from './oscillator';
import { G, LENGTH, MASSES, THREAD, TURNS, omegaFor, periodFor } from './thread';

const ten = () => periodFor() * TURNS;

const run = () =>
  MASSES.reduce<Reading[]>((acc, m) => {
    const trial = `m=${m.toFixed(3)}`;
    return upsert(upsert(acc, { key: 'm', value: m, trial }), { key: 't', value: ten(), trial });
  }, []);

describe('XI-1 колебания груза на нити', () => {
  it('период нити 1 м около 2 с и не зависит от массы', () => {
    const t = periodFor();
    expect(t).toBeGreaterThan(2);
    expect(t).toBeLessThan(2.02);
    expect(periodFor(LENGTH, G)).toBeCloseTo(2 * Math.PI * Math.sqrt(1 / G), 8);
    expect(MASSES.map(() => periodFor())).toEqual([t, t, t]);
  });

  it('десять колебаний модели длятся десять периодов, амплитуда чуть падает', () => {
    const omega = omegaFor();
    const small = oscillationTime(10, omega, 0.05, 'pendulum');
    expect(small.count).toBe(10);
    expect(small.time).toBeGreaterThan(10 * periodFor() * 0.99);
    expect(small.time).toBeLessThan(10 * periodFor() * 1.015);
    expect(small.x).toBeGreaterThan(0.02);
    expect(small.x).toBeLessThan(0.05);
    const wide = oscillationTime(4, omega, 0.22, 'pendulum');
    expect(wide.time / 4).toBeGreaterThan(periodFor());
    expect(wide.time / 4).toBeLessThan(periodFor() * 1.01);
  });

  it('честная страница даёт один и тот же период', () => {
    const rs = run();
    const page = samplePage(THREAD.notebook, rs)!;
    expect(page.rows).toHaveLength(3);
    const periods = page.rows.map((r) => r.values.T);
    expect(Math.max(...periods) - Math.min(...periods)).toBeLessThan(0.005);
    expect(page.result).toBeCloseTo(periodFor(), 2);
    expect(checkPage(THREAD.notebook, page, rs).every((i) => i.ok)).toBe(true);
  });

  it('если период заменили временем десяти колебаний, строка не сходится', () => {
    const rs = run();
    const page = samplePage(THREAD.notebook, rs, THREAD.slip)!;
    const items = checkPage(THREAD.notebook, page, rs);
    expect(items[0].ok && items[1].ok).toBe(true);
    expect(items[2].ok).toBe(false);
    expect(items[2].text).toContain('2{,}006');
  });
});
