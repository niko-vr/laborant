import { describe, expect, it } from 'vitest';
import { checkPage, samplePage, upsert } from '../notebook';
import type { Reading } from '../types';
import { BODIES, BUOYANCY, VOLUME, WATER, buoyantForce, forceFromWeights, poseOf, weightInAir, weightInWater } from './buoyancy';

const run = () =>
  BODIES.reduce<Reading[]>((acc, b) => {
    const trial = b.short;
    return upsert(upsert(acc, { key: 'P', value: weightInAir(b.rho), trial }), { key: 'Pw', value: weightInWater(b.rho, 1), trial });
  }, []);

describe('IX-10 выталкивающая сила', () => {
  it('вес в воздухе и сила Архимеда при g = 9,8', () => {
    expect(weightInAir(BODIES[0].rho)).toBeCloseTo(0.5292, 4);
    expect(weightInAir(BODIES[1].rho)).toBeCloseTo(1.5288, 4);
    expect(buoyantForce(1)).toBeCloseTo(WATER * VOLUME * 9.8, 6);
    expect(buoyantForce(1)).toBeCloseTo(0.196, 6);
  });

  it('у тел одного объёма сила одинаковая, в воде показание меньше на неё', () => {
    expect(buoyantForce(1)).toBeCloseTo(weightInAir(BODIES[0].rho) - weightInWater(BODIES[0].rho, 1), 6);
    expect(weightInWater(BODIES[1].rho, 1)).toBeCloseTo(1.3328, 4);
    expect(forceFromWeights(0.53, 0.33)).toBeCloseTo(0.2, 6);
  });

  it('неполное погружение даёт пропорционально меньшую силу', () => {
    expect(buoyantForce(0.5)).toBeCloseTo(0.098, 4);
    expect(buoyantForce(0)).toBe(0);
    expect(buoyantForce(2)).toBeCloseTo(0.196, 6);
  });

  it('вверху цилиндр в воздухе, внизу — целиком в воде, уровень поднимается', () => {
    const air = poseOf(0, true);
    const deep = poseOf(1, true);
    expect(air.frac).toBe(0);
    expect(deep.frac).toBe(1);
    expect(deep.surface).toBeLessThan(air.surface);
    expect(deep.bodyTop).toBeGreaterThan(deep.surface);
  });

  it('честная страница сходится, средняя сила около 0,20 Н', () => {
    const rs = run();
    const page = samplePage(BUOYANCY.notebook, rs)!;
    expect(page.rows).toHaveLength(2);
    expect(page.rows[0].values.F).toBeCloseTo(0.2, 2);
    expect(page.rows[1].values.F).toBeCloseTo(0.2, 2);
    expect(checkPage(BUOYANCY.notebook, page, rs).every((i) => i.ok)).toBe(true);
  });

  it('подмена выталкивающей силы показанием в воде ловится', () => {
    const rs = run();
    const page = samplePage(BUOYANCY.notebook, rs, BUOYANCY.slip)!;
    const items = checkPage(BUOYANCY.notebook, page, rs);
    expect(items[0].ok).toBe(true);
    expect(items[1].ok).toBe(false);
    expect(items[1].text).toContain('0{,}2');
  });
});
