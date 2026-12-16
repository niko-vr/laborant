import { describe, expect, it } from 'vitest';
import { checkPage, samplePage } from '../notebook';
import { neededForce, ropeDistance } from './blocks.physics';
import { BLOCKS } from './blocks';

describe('IX-8 blocks', () => {
  it('fixed vs movable force', () => {
    expect(neededForce('fixed')).toBe(2);
    expect(neededForce('movable')).toBeCloseTo(1.1, 2);
    expect(ropeDistance('movable')).toBeCloseTo(0.6, 2);
  });

  it('sample page', () => {
    const rs = [
      { key: 'P', value: 2, trial: 'неподвижный' },
      { key: 'F', value: 2, trial: 'неподвижный' },
      { key: 's', value: 0.3, trial: 'неподвижный' },
      { key: 'h', value: 0.3, trial: 'неподвижный' },
      { key: 'P', value: 2, trial: 'подвижный' },
      { key: 'F', value: 1.1, trial: 'подвижный' },
      { key: 's', value: 0.6, trial: 'подвижный' },
      { key: 'h', value: 0.3, trial: 'подвижный' },
    ];
    const page = samplePage(BLOCKS.notebook, rs)!;
    expect(checkPage(BLOCKS.notebook, page, rs).every((i) => i.ok)).toBe(true);
  });

  it('slip confuses movable force', () => {
    const rs = [
      { key: 'P', value: 2, trial: 'подвижный' },
      { key: 'F', value: 1.1, trial: 'подвижный' },
      { key: 's', value: 0.6, trial: 'подвижный' },
      { key: 'h', value: 0.3, trial: 'подвижный' },
    ];
    const page = samplePage(BLOCKS.notebook, rs, BLOCKS.slip)!;
    expect(checkPage(BLOCKS.notebook, page, rs).some((i) => !i.ok)).toBe(true);
  });
});