import { describe, expect, it } from 'vitest';
import { checkPage, samplePage, upsert } from '../notebook';
import { BLOCK_MASS, frictionForce, motionState } from './sliding.physics';
import { SLIDING } from './sliding';

describe('IX-5 sliding', () => {
  it('friction on wood', () => {
    expect(frictionForce(0.3, BLOCK_MASS)).toBeCloseTo(0.588, 2);
  });

  it('uniform band', () => {
    expect(motionState(frictionForce(0.3, BLOCK_MASS), 0.3, BLOCK_MASS)).toBe('uniform');
    expect(motionState(0.2, 0.3, BLOCK_MASS)).toBe('still');
  });

  it('sample page', () => {
    let rs: { key: string; value: number; trial?: string }[] = [];
    for (const load of [0, 1, 2]) {
      const trial = `дерево, ${load * 100} г`;
      const m = BLOCK_MASS + load * 0.1;
      const F = frictionForce(0.3, m);
      rs = upsert(upsert(rs, { key: 'm', value: m, trial }), { key: 'F', value: F, trial });
    }
    const page = samplePage(SLIDING.notebook, rs)!;
    expect(checkPage(SLIDING.notebook, page, rs).every((i) => i.ok)).toBe(true);
    expect(page.result).toBeCloseTo(0.3, 1);
  });

  it('slip on yank', () => {
    const trial = 'дерево, 0 г';
    const rs = [
      { key: 'm', value: 0.2, trial },
      { key: 'F', value: frictionForce(0.3, 0.2), trial },
    ];
    const page = samplePage(SLIDING.notebook, rs, SLIDING.slip)!;
    expect(checkPage(SLIDING.notebook, page, rs).some((i) => !i.ok)).toBe(true);
  });
});