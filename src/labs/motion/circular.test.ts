import { describe, expect, it } from 'vitest';
import { checkPage, samplePage, upsert } from '../notebook';
import type { Reading } from '../types';
import { CIRCULAR_LAB } from './circular';
import { CIRCULAR, accelFrom, periodFor, periodFrom, radiusCheck, speedFor, speedFrom, tenShown, tenTurnsFor, timeCheck, turnsAt } from './circular.physics';

const run = (radii: number[]) =>
  radii.reduce<Reading[]>((acc, r) => {
    const trial = `r=${r.toFixed(2)}`;
    return upsert(upsert(acc, { key: 'r', value: r, trial }), { key: 't', value: tenShown(r), trial });
  }, []);

describe('IX-3 движение по окружности', () => {
  it('период при r = 0,40 м равен 1,27 с', () => {
    expect(periodFor(0.4)).toBeCloseTo(1.269, 3);
  });

  it('десять оборотов при r = 0,40 м длятся 12,69 с', () => {
    expect(tenTurnsFor(0.4)).toBeCloseTo(12.69, 2);
  });

  it('ускорение по измеренному времени близко к g', () => {
    const t = tenTurnsFor(0.4);
    expect(accelFrom(0.4, periodFrom(t))).toBeCloseTo(9.81, 2);
  });

  it('скорость при r = 0,40 м равна 1,98 м/с', () => {
    expect(speedFor(0.4)).toBeCloseTo(1.98, 2);
    expect(speedFrom(0.4, periodFor(0.4))).toBeCloseTo(1.98, 2);
  });

  it('остановка после девяти оборотов завышает ускорение', () => {
    const nine = 9 * periodFor(0.4);
    const a = accelFrom(0.4, periodFrom(nine));
    expect(a).toBeGreaterThan(12);
    expect(turnsAt(nine, 0.4)).toBeCloseTo(9, 6);
  });

  it('сверка времени и радиуса', () => {
    expect(timeCheck(12.7, 12.69).ok).toBe(true);
    expect(timeCheck(11.4, 12.69).ok).toBe(false);
    expect(radiusCheck(0.4, 0.4).ok).toBe(true);
    expect(radiusCheck(0.5, 0.4).ok).toBe(false);
  });

  it('десять оборотов — это ровно десять периодов', () => {
    expect(CIRCULAR.turns).toBe(10);
    expect(tenTurnsFor(0.2)).toBeCloseTo(10 * periodFor(0.2), 9);
  });

  it('честная страница даёт ускорение около g', () => {
    const rs = run([0.3, 0.4, 0.5]);
    const page = samplePage(CIRCULAR_LAB.notebook, rs)!;
    expect(page.result).toBeGreaterThan(9.7);
    expect(page.result).toBeLessThan(9.9);
    expect(checkPage(CIRCULAR_LAB.notebook, page, rs).every((i) => i.ok)).toBe(true);
  });

  it('период без деления на десять оборотов ловится', () => {
    const rs = run([0.3, 0.4, 0.5]);
    const page = samplePage(CIRCULAR_LAB.notebook, rs, CIRCULAR_LAB.slip)!;
    const items = checkPage(CIRCULAR_LAB.notebook, page, rs);
    expect(items[2].ok).toBe(false);
    expect(items[0].ok && items[1].ok).toBe(true);
  });
});
