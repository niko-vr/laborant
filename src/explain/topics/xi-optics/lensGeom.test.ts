import { describe, expect, it } from 'vitest';
import { HC, lensGeom, ray1After, ray2 } from './lensGeom';

describe('thin lens geometry', () => {
  const cases: [number, number][] = [];
  for (const F of [2, 3, 4, 5, -2, -4, -5]) for (const d of [1, 1.5, 2.5, 3, 4.5, 6, 8, 9, 10, 12]) if (Math.abs(d - F) > 0.1) cases.push([d, F]);

  it.each(cases)('d=%s F=%s: formula 1/F = 1/d + 1/f', (d, F) => {
    const g = lensGeom(d, F);
    expect(1 / F).toBeCloseTo(1 / d + 1 / g.f, 9);
  });

  it.each(cases)('d=%s F=%s: three rays meet at the image tip', (d, F) => {
    const g = lensGeom(d, F);
    expect(ray1After(g.f, F)).toBeCloseTo(g.hi, 9);
    expect(ray2(g.f, d)).toBeCloseTo(g.hi, 9);
  });

  it.each(cases)('d=%s F=%s: focal ray meets the other rays at x = f', (d, F) => {
    const g = lensGeom(d, F);
    const slopeIn = (g.y3 - HC) / d;
    const throughFocus = HC + slopeIn * (-F + d);
    expect(throughFocus).toBeCloseTo(0, 9);
    expect(ray1After(g.f, F)).toBeCloseTo(g.y3, 9);
  });

  it('known values', () => {
    expect(lensGeom(9, 4).f).toBeCloseTo(7.2, 9);
    expect(lensGeom(9, 4).gamma).toBeCloseTo(0.8, 9);
    expect(lensGeom(6, 4).f).toBeCloseTo(12, 9);
    expect(lensGeom(2.5, 4).f).toBeCloseTo(-20 / 3, 9);
    expect(lensGeom(6, -4).f).toBeCloseTo(-2.4, 9);
    expect(lensGeom(8, 4).hi).toBeCloseTo(-HC, 9);
  });
});
