import { describe, expect, it } from 'vitest';
import { checkPage, samplePage } from '../notebook';
import type { Reading } from '../types';
import { HUMIDITY, X_3, absoluteHumidity, checkHumidity, psychrometerTable, relativeHumidity, saturation, tablePhi } from './humidity';

const rs: Reading[] = [
  { key: 'td', value: HUMIDITY.tDry },
  { key: 'tw', value: HUMIDITY.tWet },
];

describe('X-3: влажность воздуха', () => {
  it('давление насыщенного пара растёт с температурой', () => {
    expect(saturation(0)).toBeCloseTo(0.611, 2);
    expect(saturation(22)).toBeCloseTo(2.645, 1);
    expect(saturation(30)).toBeGreaterThan(saturation(20));
  });

  it('психрометр даёт влажность меньше 100 %', () => {
    const rh = relativeHumidity(22, 16);
    expect(rh).toBeGreaterThan(60);
    expect(rh).toBeLessThan(75);
    expect(relativeHumidity(22, 22)).toBe(100);
    expect(tablePhi(22, 16)).toBe(Math.round(rh));
  });

  it('абсолютная влажность считается по парциальному давлению', () => {
    const rh = relativeHumidity(22, 16);
    const rho = absoluteHumidity(22, rh);
    expect(rho).toBeGreaterThan(12);
    expect(rho).toBeLessThan(15);
  });

  it('таблица и проверка совпадают с расчётом', () => {
    const row = psychrometerTable(22, 6);
    expect(row[0]).toBe(100);
    expect(row[6]).toBe(Math.round(relativeHumidity(22, 16)));
    expect(checkHumidity(relativeHumidity(22, 16), 22, 16).ok).toBe(true);
    expect(checkHumidity(50, 22, 16).ok).toBe(false);
  });

  it('честная страница даёт φ по таблице и ρ около 13 г/м³', () => {
    const page = samplePage(X_3.notebook, rs)!;
    expect(page.rows[0].values.phi).toBe(tablePhi(22, 16));
    expect(page.result).toBeGreaterThan(12);
    expect(page.result).toBeLessThan(15);
    expect(checkPage(X_3.notebook, page, rs).every((i) => i.ok)).toBe(true);
  });

  it('сухая ткань (оба термометра одинаковы) ловится', () => {
    const page = samplePage(X_3.notebook, rs, X_3.slip)!;
    const items = checkPage(X_3.notebook, page, rs);
    expect(items[0].ok).toBe(false);
    expect(items[0].text).toContain('16');
  });
});
