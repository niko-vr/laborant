import { describe, expect, it } from 'vitest';
import { checkPage, samplePage, upsert } from '../notebook';
import type { Reading } from '../types';
import { ENERGY_LAB } from './energy';
import { BALL_MASS, HEIGHTS, INCLINE_LENGTH, descentTime, heightOf, jText, kinetic, potential, speedAtBottom, speedFromDescent, timeShown } from './energy.physics';

const run = (heights: number[]) =>
  heights.reduce<Reading[]>((acc, h) => {
    const trial = `h=${h.toFixed(2)}`;
    return upsert(upsert(acc, { key: 'h', value: h, trial }), { key: 't', value: timeShown(h), trial });
  }, []);

describe('IX-12 сохранение механической энергии', () => {
  it('время спуска с высоты 0,20 м', () => {
    const t = descentTime(INCLINE_LENGTH, 0.2);
    expect(t).toBeCloseTo(0.6058, 3);
  });

  it('скорость у нижнего края по времени спуска', () => {
    const t = descentTime(INCLINE_LENGTH, 0.2) ?? 0;
    expect(speedFromDescent(INCLINE_LENGTH, t)).toBeCloseTo(1.9809, 3);
    expect(speedAtBottom(0.2)).toBeCloseTo(1.9809, 3);
  });

  it('энергии совпадают', () => {
    const ep = potential(BALL_MASS, 0.2);
    const ek = kinetic(BALL_MASS, speedAtBottom(0.2));
    expect(ep).toBeCloseTo(0.0981, 4);
    expect(ek).toBeCloseTo(0.0981, 4);
    expect(jText(ep)).toBe('0,098 Дж');
  });

  it('длина плоскости вместо высоты даёт неверную Eп', () => {
    const wrong = potential(BALL_MASS, INCLINE_LENGTH);
    expect(wrong).toBeCloseTo(0.2943, 4);
    expect(wrong).not.toBeCloseTo(kinetic(BALL_MASS, speedAtBottom(0.2)), 2);
  });

  it('высота по умолчанию — 0,20 м', () => {
    expect(heightOf({})).toBe(HEIGHTS[1]);
    expect(heightOf({ h: 2 })).toBe(0.3);
  });

  it('честная страница сохраняет энергию', () => {
    const rs = run(HEIGHTS);
    const page = samplePage(ENERGY_LAB.notebook, rs)!;
    expect(page.result).toBeGreaterThan(0.97);
    expect(page.result).toBeLessThan(1.03);
    expect(checkPage(ENERGY_LAB.notebook, page, rs).every((i) => i.ok)).toBe(true);
  });

  it('подстановка длины вместо высоты ловится', () => {
    const rs = run(HEIGHTS);
    const page = samplePage(ENERGY_LAB.notebook, rs, ENERGY_LAB.slip)!;
    const items = checkPage(ENERGY_LAB.notebook, page, rs);
    expect(items[2].ok).toBe(false);
    expect(items[0].ok && items[1].ok).toBe(true);
  });
});
