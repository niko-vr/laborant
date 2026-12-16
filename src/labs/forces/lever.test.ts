import { describe, expect, it } from 'vitest';
import { checkPage, samplePage } from '../notebook';
import { balanced, leverTilt, moment } from './lever.physics';
import { LEVER } from './lever';

describe('IX-7 lever', () => {
  it('2N·15cm balances 1N·30cm', () => {
    const s = { leftForce: 2, leftArm: 15, rightForce: 1, rightArm: 30 };
    expect(leverTilt(s)).toBeCloseTo(0, 9);
    expect(balanced(s)).toBe(true);
  });

  it('sample balanced experiment passes', () => {
    const rs = [
      { key: 'F1', value: 2, trial: '2·15/1·30' },
      { key: 'l1', value: 15, trial: '2·15/1·30' },
      { key: 'F2', value: 1, trial: '2·15/1·30' },
      { key: 'l2', value: 30, trial: '2·15/1·30' },
      { key: 'F1', value: 3, trial: '3·10/2·15' },
      { key: 'l1', value: 10, trial: '3·10/2·15' },
      { key: 'F2', value: 2, trial: '3·10/2·15' },
      { key: 'l2', value: 15, trial: '3·10/2·15' },
    ];
    const page = samplePage(LEVER.notebook, rs)!;
    expect(page.rows[0].values.M1).toBeCloseTo(page.rows[0].values.M2, 2);
    expect(checkPage(LEVER.notebook, page, rs).every((i) => i.ok)).toBe(true);
  });

  it('slip on wrong arm fails moment check', () => {
    const trial = '2·15/1·30';
    const rs = [
      { key: 'F1', value: 2, trial },
      { key: 'l1', value: 15, trial },
      { key: 'F2', value: 1, trial },
      { key: 'l2', value: 30, trial },
    ];
    const page = samplePage(LEVER.notebook, rs, LEVER.slip)!;
    expect(moment(page.rows[0].values.F1, page.rows[0].values.l1)).not.toBeCloseTo(moment(page.rows[0].values.F2, page.rows[0].values.l2), 2);
    expect(checkPage(LEVER.notebook, page, rs).some((i) => !i.ok)).toBe(true);
  });
});