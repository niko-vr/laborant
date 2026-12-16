import { describe, expect, it } from 'vitest';
import { checkPage, samplePage } from '../notebook';
import type { Reading } from '../types';
import { VIII_2 } from './capacity';
import {
  BOIL_T,
  C_WATER,
  CYLINDER_C,
  CYLINDER_MASS,
  calorimeterTemperature,
  finalTemperature,
  specificHeat,
  substanceOf,
} from './heatPhysics';

const rs: Reading[] = [
  { key: 'm', value: CYLINDER_MASS * 1000 },
  { key: 'mw', value: 100 },
  { key: 'tw', value: 20 },
  { key: 'th', value: BOIL_T },
  { key: 't', value: finalTemperature(CYLINDER_MASS, 0.1, 20, CYLINDER_C, BOIL_T) },
];

describe('удельная теплоёмкость VIII-2', () => {
  it('алюминий 900 Дж/(кг·°C) даёт конечную температуру 27,7 °C', () => {
    const t = finalTemperature(CYLINDER_MASS, 0.1, 20, CYLINDER_C, BOIL_T);
    expect(t).toBeCloseTo(27.74, 1);
  });

  it('по конечной температуре возвращается c ≈ 900', () => {
    const t = finalTemperature(CYLINDER_MASS, 0.1, 20, CYLINDER_C, BOIL_T);
    const c = specificHeat(CYLINDER_MASS, 0.1, 20, t, BOIL_T);
    expect(c).not.toBeNull();
    expect(c as number).toBeCloseTo(900, 6);
    expect(C_WATER).toBe(4200);
  });

  it('холодный цилиндр не даёт теплоёмкости: делить на ноль нельзя', () => {
    expect(specificHeat(CYLINDER_MASS, 0.1, 20, 20, 20)).toBeNull();
  });

  it('неперемешанная вода даёт заниженную теплоёмкость', () => {
    const params = { mw: 100, tw: 20, heated: 1, transferred: 1, stirred: 0 };
    const t = calorimeterTemperature(params);
    expect(t).toBeCloseTo(22.32, 1);
    const c = specificHeat(CYLINDER_MASS, 0.1, 20, t, BOIL_T);
    expect(c as number).toBeLessThan(400);
  });

  it('вещество узнаётся по таблице, далёкое значение не узнаётся', () => {
    expect(substanceOf(900)?.name).toBe('алюминий');
    expect(substanceOf(380)?.name).toBe('латунь');
    expect(substanceOf(2000)).toBeNull();
  });

  it('честная страница даёт c около 900', () => {
    const page = samplePage(VIII_2.notebook, rs)!;
    expect(page.result).toBeGreaterThan(850);
    expect(page.result).toBeLessThan(950);
    expect(checkPage(VIII_2.notebook, page, rs).every((i) => i.ok)).toBe(true);
  });

  it('отсчёт до перемешивания ловится', () => {
    const page = samplePage(VIII_2.notebook, rs, VIII_2.slip)!;
    const items = checkPage(VIII_2.notebook, page, rs);
    expect(items[0].ok).toBe(false);
    expect(items[0].text).toContain('27');
  });
});
