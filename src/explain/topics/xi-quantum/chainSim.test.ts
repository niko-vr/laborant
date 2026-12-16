import { describe, expect, it } from 'vitest';
import { LAYOUT, simulateChain } from './chainSim';

const fissions = (n: number, rods: number) => simulateChain(n, rods).fissionTimes.length;

describe('chain reaction simulation', () => {
  it('has enough uranium nuclei for the slider', () => {
    expect(LAYOUT.length).toBeGreaterThanOrEqual(45);
  });

  it('is deterministic', () => {
    expect(simulateChain(45, 0).fissionTimes).toEqual(simulateChain(45, 0).fissionTimes);
  });

  it('dies out in a small lump and spreads through a big one', () => {
    expect(fissions(10, 0)).toBeLessThanOrEqual(4);
    expect(fissions(45, 0)).toBeGreaterThanOrEqual(0.8 * 45);
  });

  it('is slowed down by absorber rods', () => {
    expect(fissions(45, 60)).toBeLessThan(0.5 * fissions(45, 0));
  });
});
