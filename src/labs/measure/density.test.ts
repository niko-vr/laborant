import { describe, expect, it } from 'vitest';
import { checkPage, samplePage } from '../notebook';
import { DENSITY } from './density';
import { BODY_VOLUME, MATERIALS, V1, WEIGHTS, balanced, beamTilt, bodyMass, densityOf, materialName, volumeLevel, weightSum } from './density.physics';

describe('VII-5 плотность', () => {
  it('разновесы собирают массу своего тела', () => {
    expect(WEIGHTS.reduce((s, w) => s + w, 0)).toBe(210);
    expect(bodyMass(MATERIALS[0])).toBe(54);
    expect(bodyMass(MATERIALS[1])).toBe(156);
    expect(bodyMass(MATERIALS[2])).toBe(178);
    const pan = [1, 6, 7];
    expect(weightSum(pan)).toBe(54);
    expect(balanced(pan, 54)).toBe(true);
    expect(balanced([1], 54)).toBe(false);
    expect(beamTilt(pan, 54)).toBe(0);
  });

  it('плотность узнаёт вещество, неполное погружение — нет', () => {
    expect(densityOf(54, 20)).toBeCloseTo(2.7, 5);
    expect(materialName(2.7)).toBe('алюминий');
    expect(materialName(7.8)).toBe('железо');
    expect(materialName(8.9)).toBe('медь');
    expect(materialName(54 / 12)).toBe('вещество не из таблицы');
    expect(volumeLevel(1)).toBe(V1 + BODY_VOLUME);
    expect(volumeLevel(0.5)).toBe(50);
  });

  it('честная страница даёт 2,7 г/см³', () => {
    const rs = [
      { key: 'm', value: 54 },
      { key: 'v1', value: V1 },
      { key: 'v2', value: 60 },
    ];
    const page = samplePage(DENSITY.notebook, rs)!;
    expect(page.result).toBe(2.7);
    expect(checkPage(DENSITY.notebook, page, rs).every((i) => i.ok)).toBe(true);
  });

  it('объём по конечному уровню завышает плотность и не сходится', () => {
    const rs = [
      { key: 'm', value: 54 },
      { key: 'v1', value: 40 },
      { key: 'v2', value: 60 },
    ];
    const page = samplePage(DENSITY.notebook, rs, DENSITY.slip)!;
    const items = checkPage(DENSITY.notebook, page, rs);
    expect(items[0].ok).toBe(false);
    expect(items[0].text).toContain('20');
    expect(items[items.length - 1].ok).toBe(false);
  });
});
