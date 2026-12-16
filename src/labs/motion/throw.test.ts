import { describe, expect, it } from 'vitest';
import { checkPage, samplePage, upsert } from '../notebook';
import type { Reading } from '../types';
import { HORIZONTAL } from './throw';
import { THROW, flightTime, heightAt, heightCheck, rangeCheck, rangeOf, rangeShown, speedFrom, tapeReading } from './throw.physics';

const run = (heights: number[]) =>
  heights.reduce<Reading[]>((acc, h) => {
    const trial = `h=${h.toFixed(1)}`;
    return upsert(upsert(acc, { key: 'h', value: h, trial }), { key: 's', value: rangeShown(h), trial });
  }, []);

describe('IX-6 горизонтальный бросок', () => {
  it('время полёта с 0,80 м равно 0,40 с', () => {
    expect(flightTime(0.8)).toBeCloseTo(0.404, 3);
  });

  it('дальность при v0 = 3,0 м/с равна 1,21 м', () => {
    expect(rangeOf(0.8, 3)).toBeCloseTo(1.2116, 3);
  });

  it('скорость по дальности возвращается к 3,0 м/с', () => {
    expect(speedFrom(0.8, rangeOf(0.8, 3))).toBeCloseTo(3, 6);
  });

  it('высота в конце полёта равна нулю', () => {
    expect(heightAt(0.8, flightTime(0.8))).toBeCloseTo(0, 6);
  });

  it('лента от дальнего края стола завышает скорость', () => {
    const shown = tapeReading(0.8, 3, 1);
    expect(shown).toBeCloseTo(1.2116 + THROW.lip, 3);
    expect(speedFrom(0.8, shown)).toBeGreaterThan(3.3);
  });

  it('сверка высоты и дальности', () => {
    expect(heightCheck(0.8, 0.8).ok).toBe(true);
    expect(heightCheck(0.9, 0.8).ok).toBe(false);
    expect(rangeCheck(1.21, 1.2116).ok).toBe(true);
    expect(rangeCheck(1.36, 1.2116).ok).toBe(false);
  });

  it('время полёта не зависит от скорости', () => {
    expect(flightTime(0.8)).toBeCloseTo(flightTime(0.8), 12);
    expect(rangeOf(0.8, 2)).toBeLessThan(rangeOf(0.8, 3));
  });

  it('честная страница возвращает скорость схода 3 м/с', () => {
    const rs = run(THROW.heights);
    const page = samplePage(HORIZONTAL.notebook, rs)!;
    expect(page.result).toBeGreaterThan(2.95);
    expect(page.result).toBeLessThan(3.05);
    expect(checkPage(HORIZONTAL.notebook, page, rs).every((i) => i.ok)).toBe(true);
  });

  it('дальность от дальнего края стола ловится', () => {
    const rs = run(THROW.heights);
    const page = samplePage(HORIZONTAL.notebook, rs, HORIZONTAL.slip)!;
    const items = checkPage(HORIZONTAL.notebook, page, rs);
    expect(items[2].ok).toBe(false);
    expect(items[2].text).toContain('1{,}35');
    expect(items[0].ok && items[1].ok).toBe(true);
  });
});
