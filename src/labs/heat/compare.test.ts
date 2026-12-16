import { describe, expect, it } from 'vitest';
import { checkPage, samplePage, upsert } from '../notebook';
import type { Reading } from '../types';
import { VIII_1 } from './compare';
import {
  COLD_T,
  C_WATER,
  HOT_WATER_T,
  displayedTemperature,
  heatBalance,
  heatFromHot,
  heatToCold,
  massOfVolume,
  mixTemperature,
} from './heatPhysics';

const run = (): Reading[] => {
  const rows: Reading[] = [
    { key: 'm1', value: 100 },
    { key: 't1', value: COLD_T },
    { key: 'm2', value: 100 },
    { key: 't2', value: HOT_WATER_T },
    { key: 't', value: mixTemperature(0.1, COLD_T, 0.1, HOT_WATER_T) },
  ];
  return rows.reduce<Reading[]>((acc, r) => upsert(acc, r), []);
};

describe('теплообмен VIII-1', () => {
  it('смесь равных масс 20 и 80 °C даёт 50 °C', () => {
    expect(mixTemperature(0.1, 20, 0.1, 80)).toBeCloseTo(50, 9);
  });

  it('теплоты равны: по 12 600 Дж', () => {
    const balance = heatBalance(0.1, 20, 0.1, 80, 50);
    expect(balance.q1).toBeCloseTo(12600, 6);
    expect(balance.q2).toBeCloseTo(12600, 6);
    expect(balance.ok).toBe(true);
    expect(C_WATER).toBe(4200);
  });

  it('неперемешанная вода даёт неверное показание и неравные теплоты', () => {
    const params = { v1: 100, t1: 20, v2: 100, t2: 80, mixed: 1, stirred: 0 };
    const t = displayedTemperature(params);
    expect(t).toBeCloseTo(29, 6);
    const balance = heatBalance(0.1, 20, 0.1, 80, t);
    expect(balance.ok).toBe(false);
    expect(balance.q1).toBeLessThan(balance.q2);
  });

  it('после перемешивания термометр показывает 50 °C', () => {
    expect(displayedTemperature({ v1: 100, t1: 20, v2: 100, t2: 80, mixed: 1, stirred: 1 })).toBeCloseTo(50, 9);
  });

  it('до переливания термометр показывает температуру холодной воды', () => {
    expect(displayedTemperature({ v1: 100, t1: 20, v2: 100, t2: 80, mixed: 0, stirred: 0 })).toBe(20);
  });

  it('масса воды из объёма: 100 мл — это 0,100 кг', () => {
    expect(massOfVolume(100)).toBeCloseTo(0.1, 9);
    expect(heatToCold(0.1, 20, 50)).toBeCloseTo(12600, 6);
    expect(heatFromHot(0.1, 80, 50)).toBeCloseTo(12600, 6);
  });

  it('честная страница сходится и даёт 12 600 Дж', () => {
    const rs = run();
    const page = samplePage(VIII_1.notebook, rs)!;
    expect(page.result).toBeCloseTo(12.6, 1);
    expect(checkPage(VIII_1.notebook, page, rs).every((i) => i.ok)).toBe(true);
  });

  it('температура до перемешивания ловится сверкой', () => {
    const rs = run();
    const page = samplePage(VIII_1.notebook, rs, VIII_1.slip)!;
    const items = checkPage(VIII_1.notebook, page, rs);
    expect(items[0].ok).toBe(false);
    expect(items[0].text).toContain('50');
  });
});
