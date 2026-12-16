import { describe, expect, it } from 'vitest';
import { checkPage, samplePage, upsert } from '../notebook';
import type { Reading } from '../types';
import { BLOCK_MASS, SURFACES, dialForce, kineticForce, muOf, pullStep } from './friction.physics';
import { FRICTION } from './friction';

describe('VII-6 friction', () => {
  it('kinetic μ matches surface', () => {
    const F = kineticForce({ surface: 0, load: 0 });
    expect(muOf(dialForce(F), BLOCK_MASS)).toBeCloseTo(SURFACES[0].muK, 2);
  });

  it('static holds block below limit', () => {
    const limit = SURFACES[0].muS * BLOCK_MASS * 9.8;
    const step = pullStep({ x: 0, v: 0, force: 0 }, limit / 90, { surface: 0, load: 0 }, 0.016);
    expect(step.v).toBe(0);
  });

  it('sample page passes', () => {
    let rs: Reading[] = [];
    const grams = [0, 100, 200];
    for (const load of [0, 1, 2]) {
      const trial = `дерево, ${grams[load]} г`;
      const m = BLOCK_MASS + [0, 0.1, 0.2][load];
      const F = dialForce(kineticForce({ surface: 0, load }));
      rs = upsert(upsert(rs, { key: 'm', value: m, trial }), { key: 'F', value: F, trial });
    }
    const page = samplePage(FRICTION.notebook, rs)!;
    expect(checkPage(FRICTION.notebook, page, rs).every((i) => i.ok)).toBe(true);
  });

  it('slip with static force is caught', () => {
    const trial = 'дерево, 100 г';
    const m = 0.3;
    const F = dialForce(kineticForce({ surface: 0, load: 1 }));
    const rs = [
      { key: 'm', value: m, trial },
      { key: 'F', value: F, trial },
    ];
    const page = samplePage(FRICTION.notebook, rs, FRICTION.slip)!;
    const items = checkPage(FRICTION.notebook, page, rs);
    expect(items.some((i) => !i.ok)).toBe(true);
  });
});