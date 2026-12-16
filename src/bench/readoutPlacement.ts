/**
 * Where the instrument readout popover goes on the bench table.
 *
 * Pure geometry (no DOM) so it can be unit-tested. All numbers are table pixels.
 * The popover sits beside the instrument (right, left, below, above, in that order of
 * preference), is kept fully inside the table, never overlaps the instrument itself
 * and, when possible, does not cover the other parts either.
 */
export type Side = 'right' | 'left' | 'bottom' | 'top';
export type Rect = { x: number; y: number; w: number; h: number };
export type Size = { w: number; h: number };

export type Placement = {
  side: Side;
  left: number;
  top: number;
  w: number;
  h: number;
  /** Arrow centre along the popover edge that faces the instrument (px from that edge's start). */
  arrow: number;
  /** False when nothing fitted and the popover had to be squeezed (it then scrolls). */
  fits: boolean;
};

export const SIDES: Side[] = ['right', 'left', 'bottom', 'top'];
/** Distance between the instrument and the popover; the arrow lives in this gap. */
export const GAP = 12;
/** Minimum distance from the popover to the table edge. */
export const MARGIN = 8;
/** Keep the arrow this far from the popover corners. */
export const ARROW_INSET = 22;

const overlap = (a: Rect, b: Rect) => {
  const w = Math.min(a.x + a.w, b.x + b.w) - Math.max(a.x, b.x);
  const h = Math.min(a.y + a.h, b.y + b.h) - Math.max(a.y, b.y);
  return w > 0 && h > 0 ? w * h : 0;
};

export const clamp = (v: number, lo: number, hi: number) => Math.max(lo, Math.min(hi, v));

function place(side: Side, anchor: Rect, size: Size, bounds: Size): Placement {
  const cx = anchor.x + anchor.w / 2;
  const cy = anchor.y + anchor.h / 2;
  let left: number;
  let top: number;
  if (side === 'right' || side === 'left') {
    left = side === 'right' ? anchor.x + anchor.w + GAP : anchor.x - GAP - size.w;
    top = clamp(cy - size.h / 2, MARGIN, Math.max(MARGIN, bounds.h - MARGIN - size.h));
  } else {
    top = side === 'bottom' ? anchor.y + anchor.h + GAP : anchor.y - GAP - size.h;
    left = clamp(cx - size.w / 2, MARGIN, Math.max(MARGIN, bounds.w - MARGIN - size.w));
  }
  const along = side === 'right' || side === 'left' ? cy - top : cx - left;
  const len = side === 'right' || side === 'left' ? size.h : size.w;
  return { side, left, top, w: size.w, h: size.h, arrow: clamp(along, ARROW_INSET, len - ARROW_INSET), fits: true };
}

const inside = (p: Placement, bounds: Size) =>
  p.left >= MARGIN - 0.01 && p.top >= MARGIN - 0.01 && p.left + p.w <= bounds.w - MARGIN + 0.01 && p.top + p.h <= bounds.h - MARGIN + 0.01;

const rectOf = (p: Placement): Rect => ({ x: p.left, y: p.top, w: p.w, h: p.h });

/**
 * @param anchor the instrument's rectangle on the table
 * @param sizes candidate popover sizes, biggest (most readable) first
 * @param bounds the table's size
 * @param others rectangles of the other parts, which we try not to cover
 */
export function placeReadout(anchor: Rect, sizes: Size[], bounds: Size, others: Rect[] = []): Placement {
  const clean: Placement[] = [];
  const crowded: Placement[] = [];
  for (const size of sizes) {
    for (const side of SIDES) {
      const p = place(side, anchor, size, bounds);
      if (!inside(p, bounds) || overlap(rectOf(p), anchor) > 0) continue;
      (others.some((o) => overlap(rectOf(p), o) > 0) ? crowded : clean).push(p);
    }
  }
  if (clean[0]) return clean[0];
  if (crowded[0]) return crowded[0];

  // Nothing fits at any size: take the side with the most free room and squeeze to it.
  const small = sizes[sizes.length - 1];
  const room: Record<Side, number> = {
    right: bounds.w - MARGIN - (anchor.x + anchor.w + GAP),
    left: anchor.x - GAP - MARGIN,
    bottom: bounds.h - MARGIN - (anchor.y + anchor.h + GAP),
    top: anchor.y - GAP - MARGIN,
  };
  const side = SIDES.reduce((best, s) => (room[s] > room[best] ? s : best), SIDES[0]);
  const squeezed: Size =
    side === 'right' || side === 'left'
      ? { w: Math.max(80, Math.min(small.w, room[side])), h: Math.min(small.h, bounds.h - 2 * MARGIN) }
      : { w: Math.min(small.w, bounds.w - 2 * MARGIN), h: Math.max(80, Math.min(small.h, room[side])) };
  const p = place(side, anchor, squeezed, bounds);
  p.left = clamp(p.left, MARGIN, Math.max(MARGIN, bounds.w - MARGIN - p.w));
  p.top = clamp(p.top, MARGIN, Math.max(MARGIN, bounds.h - MARGIN - p.h));
  p.fits = false;
  return p;
}

/** Popover geometry: border 2 + padding 8/10, header 32 + gap 6, scale drawn at 340:236. */
export const POP_PAD_X = 10;
export const POP_BORDER = 2;
const HEAD = 32;
const HEAD_GAP = 6;
const PAD_Y_TOP = 8;
const PAD_Y_BOTTOM = 10;

/** Height of the drawn scale for a popover of width w (the Loupe viewBox is 340x236). */
export const scaleHeight = (w: number) => Math.max(40, Math.round(((w - 2 * POP_BORDER - 2 * POP_PAD_X) * 236) / 340));

export function readoutSize(w: number): Size & { scaleH: number } {
  const scaleH = scaleHeight(w);
  return { w, h: 2 * POP_BORDER + PAD_Y_TOP + HEAD + HEAD_GAP + scaleH + PAD_Y_BOTTOM, scaleH };
}

/** Candidate widths, most readable first, never wider than the table allows. */
export function readoutSizes(tableW: number): (Size & { scaleH: number })[] {
  const max = tableW - 2 * MARGIN;
  const widths = [236, 204, 172].filter((w) => w <= max);
  return (widths.length ? widths : [Math.max(120, max)]).map(readoutSize);
}
