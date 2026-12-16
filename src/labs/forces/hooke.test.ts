import { describe, expect, it } from 'vitest';
import { checkPage, samplePage, upsert } from '../notebook';
import type { Reading } from '../types';
import { extensionCm, G, HOOKE, K } from './hooke';

const run = (masses: number[]) =>
  masses.reduce<Reading[]>((acc, m) => {
    const trial = `m=${m.toFixed(1)}`;
    return upsert(upsert(acc, { key: 'x', value: extensionCm(m), trial }), { key: 'F', value: m * G, trial });
  }, []);

describe('IX-4 Hooke', () => {
  it('extension follows x = mg/k', () => {
    expect(extensionCm(0.1)).toBeCloseTo(2.45, 2);
    expect(extensionCm(0.3)).toBeCloseTo(7.35, 2);
  });

  it('an honest page passes and gives k ≈ 40 N/m', () => {
    const rs = run([0.1, 0.2, 0.3]);
    const page = samplePage(HOOKE.notebook, rs)!;
    expect(page.result).toBeGreaterThan(K * 0.95);
    expect(page.result).toBeLessThan(K * 1.05);
    expect(checkPage(HOOKE.notebook, page, rs).every((i) => i.ok)).toBe(true);
  });

  it('the sample slip (pointer position instead of extension) is caught', () => {
    const rs = run([0.1, 0.2, 0.3]);
    const page = samplePage(HOOKE.notebook, rs, HOOKE.slip)!;
    const items = checkPage(HOOKE.notebook, page, rs);
    expect(items[2].ok).toBe(false);
    expect(items[2].text).toContain('7{,}35');
    expect(items[0].ok && items[1].ok).toBe(true);
  });
});
