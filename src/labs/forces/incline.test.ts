import { describe, expect, it } from 'vitest';
import { checkPage, samplePage } from '../notebook';
import { efficiency, heightOf, pullForce, totalWork, usefulWork } from './incline.physics';
import { INCLINE } from './incline';

describe('IX-9 incline', () => {
  it('30° geometry', () => {
    expect(heightOf(30)).toBeCloseTo(0.3, 3);
    expect(pullForce(30)).toBeCloseTo(1.2, 1);
    expect(efficiency(30, pullForce(30))).toBeCloseTo(81.6, 0);
  });

  it('sample page', () => {
    const rs = [
      { key: 'h', value: heightOf(25), trial: '25°' },
      { key: 'F', value: pullForce(25), trial: '25°' },
      { key: 'h', value: heightOf(30), trial: '30°' },
      { key: 'F', value: pullForce(30), trial: '30°' },
    ];
    const page = samplePage(INCLINE.notebook, rs)!;
    expect(checkPage(INCLINE.notebook, page, rs).every((i) => i.ok)).toBe(true);
  });

  it('slip lowers eta', () => {
    const rs = [
      { key: 'h', value: heightOf(30), trial: '30°' },
      { key: 'F', value: pullForce(30), trial: '30°' },
    ];
    const page = samplePage(INCLINE.notebook, rs, INCLINE.slip)!;
    expect(page.rows[0].values.eta).toBeLessThan(81);
    expect(checkPage(INCLINE.notebook, page, rs).some((i) => !i.ok)).toBe(true);
  });

  it('works', () => {
    expect(usefulWork(30)).toBeCloseTo(0.588, 2);
    expect(totalWork(pullForce(30))).toBeCloseTo(0.72, 1);
  });
});