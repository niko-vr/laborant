import { describe, expect, it } from 'vitest';
import { ARROW_INSET, GAP, MARGIN, placeReadout, readoutSizes, scaleHeight, type Rect } from './readoutPlacement';

const overlaps = (a: Rect, b: Rect) => Math.min(a.x + a.w, b.x + b.w) > Math.max(a.x, b.x) && Math.min(a.y + a.h, b.y + b.h) > Math.max(a.y, b.y);
const box = (p: { left: number; top: number; w: number; h: number }): Rect => ({ x: p.left, y: p.top, w: p.w, h: p.h });
const meterAt = (cx: number, cy: number): Rect => ({ x: cx - 62, y: cy - 64, w: 124, h: 128 });

describe('readoutSizes', () => {
  it('goes from the most readable width to the narrowest and never exceeds the table', () => {
    expect(readoutSizes(420).map((s) => s.w)).toEqual([236, 204, 172]);
    expect(readoutSizes(220).map((s) => s.w)).toEqual([204, 172]);
    expect(readoutSizes(140).map((s) => s.w)).toEqual([124]);
  });
  it('keeps the scale at the Loupe aspect ratio', () => {
    const s = readoutSizes(420)[0];
    expect(s.scaleH).toBe(scaleHeight(236));
    expect(s.h).toBeGreaterThan(s.scaleH);
  });
});

describe('placeReadout', () => {
  const sizes = readoutSizes(420);
  const table = { w: 420, h: 520 };

  it('prefers the right side when there is room', () => {
    const p = placeReadout(meterAt(70, 200), sizes, table);
    expect(p.side).toBe('right');
    expect(p.left).toBeGreaterThanOrEqual(meterAt(70, 200).x + 124 + GAP - 0.01);
    expect(p.fits).toBe(true);
  });

  it('flips to the left when the instrument is near the right edge', () => {
    const p = placeReadout(meterAt(360, 200), sizes, table);
    expect(p.side).toBe('left');
  });

  it('goes below or above on a narrow table, never over the instrument', () => {
    const narrow = { w: 340, h: 520 };
    const s = readoutSizes(narrow.w);
    const low = placeReadout(meterAt(170, 120), s, narrow);
    expect(low.side).toBe('bottom');
    const high = placeReadout(meterAt(170, 400), s, narrow);
    expect(high.side).toBe('top');
    for (const p of [low, high]) expect(overlaps(box(p), meterAt(170, p === low ? 120 : 400))).toBe(false);
  });

  it('stays fully inside the table for every instrument position', () => {
    for (const t of [{ w: 340, h: 360 }, { w: 360, h: 420 }, { w: 414, h: 480 }, { w: 420, h: 700 }]) {
      const s = readoutSizes(t.w);
      for (let x = 62; x <= t.w - 62; x += 29) {
        for (let y = 78; y <= t.h - 68; y += 31) {
          const a = meterAt(x, y);
          const p = placeReadout(a, s, t);
          if (!p.fits) continue;
          expect(p.left).toBeGreaterThanOrEqual(MARGIN - 0.01);
          expect(p.top).toBeGreaterThanOrEqual(MARGIN - 0.01);
          expect(p.left + p.w).toBeLessThanOrEqual(t.w - MARGIN + 0.01);
          expect(p.top + p.h).toBeLessThanOrEqual(t.h - MARGIN + 0.01);
          expect(overlaps(box(p), a)).toBe(false);
          expect(p.arrow).toBeGreaterThanOrEqual(ARROW_INSET);
        }
      }
    }
  });

  it('points the arrow at the middle of the instrument when it can', () => {
    const a = meterAt(70, 260);
    const p = placeReadout(a, sizes, table);
    expect(p.top + p.arrow).toBeCloseTo(a.y + a.h / 2, 0);
  });

  it('avoids covering other parts when another side is free', () => {
    const a = meterAt(70, 200);
    const blocker: Rect = { x: 190, y: 120, w: 110, h: 160 };
    const p = placeReadout(a, sizes, table, [blocker]);
    expect(overlaps(box(p), blocker)).toBe(false);
  });

  it('still opens (over other parts) when every side is crowded', () => {
    const a = meterAt(70, 200);
    const p = placeReadout(a, sizes, table, [{ x: 0, y: 0, w: 420, h: 520 }]);
    expect(p.fits).toBe(true);
    expect(overlaps(box(p), a)).toBe(false);
  });

  it('squeezes and flags it when the table is too small for any size', () => {
    const tiny = { w: 200, h: 200 };
    const p = placeReadout(meterAt(100, 100), readoutSizes(tiny.w), tiny);
    expect(p.fits).toBe(false);
    expect(p.left).toBeGreaterThanOrEqual(MARGIN);
    expect(p.top).toBeGreaterThanOrEqual(MARGIN);
    expect(p.left + p.w).toBeLessThanOrEqual(tiny.w - MARGIN + 0.01);
    expect(p.top + p.h).toBeLessThanOrEqual(tiny.h - MARGIN + 0.01);
  });
});
