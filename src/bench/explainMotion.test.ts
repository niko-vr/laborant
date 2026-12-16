import { describe, expect, it } from 'vitest';
import { LAMP_R, SOURCE_EMF } from '../circuit/solver';
import { FLOW_PERIOD_PX, lampLevel, wireFlow } from './explainMotion';

describe('explain motion values', () => {
  it('wire flow follows the solver sign', () => {
    expect(wireFlow(0.24).direction).toBe('normal');
    expect(wireFlow(-0.24).direction).toBe('reverse');
    expect(wireFlow(0).flowing).toBe(false);
    expect(wireFlow(0.001).flowing).toBe(false);
  });

  it('wire flow gets faster and wider with more current, within limits', () => {
    const weak = wireFlow(0.06);
    const lamp = wireFlow(0.24);
    const strong = wireFlow(2);
    expect(lamp.duration).toBeLessThan(weak.duration);
    expect(strong.duration).toBeLessThan(lamp.duration);
    expect(strong.duration).toBeGreaterThanOrEqual(0.1);
    expect(strong.width).toBeGreaterThan(lamp.width);
    expect(strong.opacity).toBeGreaterThanOrEqual(lamp.opacity);
    expect(strong.opacity).toBeLessThanOrEqual(1);
    expect(FLOW_PERIOD_PX).toBe(14);
    expect(wireFlow(-1.5).color).toBe('#FF5B3A');
  });

  it('lamp level ramps from 0 to 1 with lamp power', () => {
    const full = (SOURCE_EMF * SOURCE_EMF) / LAMP_R;
    expect(lampLevel(0)).toBe(0);
    expect(lampLevel(-1)).toBe(0);
    expect(lampLevel(full / 2)).toBeCloseTo(0.5);
    expect(lampLevel(full)).toBe(1);
    expect(lampLevel(full * 5)).toBe(1);
  });
});
