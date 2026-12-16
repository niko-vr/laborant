import type { PointerEvent, ReactNode } from 'react';
import { C } from '../../kit';

export type Pt = [number, number];
export type Rect = { x0: number; y0: number; x1: number; y1: number };

export const ease = (u: number) => {
  const x = Math.max(0, Math.min(1, u));
  return x * x * (3 - 2 * x);
};
export const lerp = (a: number, b: number, u: number) => a + (b - a) * u;

/** Число без лишнего «,0»: 4 → «4», 7,25 → «7,3». */
export const n1 = (v: number, digits = 1) => {
  const s = v.toFixed(digits).replace(/\.?0+$/, '').replace('.', ',').replace(/^-/, '−');
  return s === '−0' ? '0' : s;
};

/** Подпись с белым ореолом: читается поверх линий. */
export function Halo({
  x,
  y,
  children,
  color = C.ink,
  size = 13,
  anchor = 'start',
  weight = 800,
  opacity = 1,
}: {
  x: number;
  y: number;
  children: ReactNode;
  color?: string;
  size?: number;
  anchor?: 'start' | 'middle' | 'end';
  weight?: number;
  opacity?: number;
}) {
  return (
    <text
      x={x}
      y={y}
      fill={color}
      fontSize={size}
      fontWeight={weight}
      textAnchor={anchor}
      opacity={opacity}
      stroke={C.paper}
      strokeWidth={4}
      strokeLinejoin="round"
      paintOrder="stroke"
      style={{ fontFamily: 'Nunito, system-ui' }}
    >
      {children}
    </text>
  );
}

/** Отрезок, обрезанный прямоугольником (Лян — Барски). */
export function clipSeg(a: Pt, b: Pt, r: Rect): [Pt, Pt] | null {
  let t0 = 0;
  let t1 = 1;
  const dx = b[0] - a[0];
  const dy = b[1] - a[1];
  const p = [-dx, dx, -dy, dy];
  const q = [a[0] - r.x0, r.x1 - a[0], a[1] - r.y0, r.y1 - a[1]];
  for (let i = 0; i < 4; i += 1) {
    if (p[i] === 0) {
      if (q[i] < 0) return null;
    } else {
      const u = q[i] / p[i];
      if (p[i] < 0) {
        if (u > t1) return null;
        t0 = Math.max(t0, u);
      } else {
        if (u < t0) return null;
        t1 = Math.min(t1, u);
      }
    }
  }
  return [
    [a[0] + t0 * dx, a[1] + t0 * dy],
    [a[0] + t1 * dx, a[1] + t1 * dy],
  ];
}

export function Chevron({ a, b, at = 0.5, color, size = 7.5 }: { a: Pt; b: Pt; at?: number; color: string; size?: number }) {
  const len = Math.hypot(b[0] - a[0], b[1] - a[1]);
  if (len < size * 2.2) return null;
  const ux = (b[0] - a[0]) / len;
  const uy = (b[1] - a[1]) / len;
  const cx = a[0] + (b[0] - a[0]) * at;
  const cy = a[1] + (b[1] - a[1]) * at;
  const tx = cx + ux * size * 0.7;
  const ty = cy + uy * size * 0.7;
  const bx = cx - ux * size * 0.7;
  const by = cy - uy * size * 0.7;
  return <path d={`M${tx} ${ty} L${bx - uy * size * 0.62} ${by + ux * size * 0.62} L${bx + uy * size * 0.62} ${by - ux * size * 0.62} Z`} fill={color} />;
}

export type Seg = {
  a: Pt;
  b: Pt;
  dashed?: boolean;
  faint?: boolean;
  /** Не рисовать стрелку направления. */
  noArrow?: boolean;
};

/**
 * Луч из отрезков. Сплошные отрезки проявляются по порядку по мере prog (0…1),
 * пунктирные («продолжения») показываются с прозрачностью extra.
 */
export function Ray({ segs, color, prog = 1, extra = 1, width = 2.8, rect }: { segs: Seg[]; color: string; prog?: number; extra?: number; width?: number; rect: Rect }) {
  const clipped = segs
    .map((s) => ({ s, c: clipSeg(s.a, s.b, rect) }))
    .filter((x): x is { s: Seg; c: [Pt, Pt] } => x.c !== null);
  const solid = clipped.filter((x) => !x.s.dashed);
  const total = solid.reduce((acc, x) => acc + Math.hypot(x.c[1][0] - x.c[0][0], x.c[1][1] - x.c[0][1]), 0);
  let used = 0;
  const parts: ReactNode[] = [];
  clipped.forEach((x, i) => {
    const [p, q] = x.c;
    const len = Math.hypot(q[0] - p[0], q[1] - p[1]);
    if (x.s.dashed) {
      if (extra > 0 && prog >= 1) {
        parts.push(
          <line key={i} x1={p[0]} y1={p[1]} x2={q[0]} y2={q[1]} stroke={color} strokeWidth={width * 0.8} strokeDasharray="5 5" strokeLinecap="round" opacity={0.75 * extra} />,
        );
      }
      return;
    }
    const start = used;
    used += len;
    const frac = len === 0 ? 0 : Math.max(0, Math.min(1, (prog * total - start) / len));
    if (frac <= 0) return;
    const e: Pt = [p[0] + (q[0] - p[0]) * frac, p[1] + (q[1] - p[1]) * frac];
    parts.push(
      <g key={i} opacity={x.s.faint ? 0.38 : 1}>
        <line x1={p[0]} y1={p[1]} x2={e[0]} y2={e[1]} stroke={color} strokeWidth={width} strokeLinecap="round" />
        {!x.s.faint && !x.s.noArrow && frac >= 0.55 && <Chevron a={p} b={q} at={0.5} color={color} />}
      </g>,
    );
  });
  return <g>{parts}</g>;
}

/** Координаты указателя в системе SVG-сцены. */
export function svgPoint(e: PointerEvent<SVGElement>): Pt {
  const svg = e.currentTarget.ownerSVGElement as SVGSVGElement;
  const m = svg.getScreenCTM();
  if (!m) return [0, 0];
  const pt = svg.createSVGPoint();
  pt.x = e.clientX;
  pt.y = e.clientY;
  const r = pt.matrixTransform(m.inverse());
  return [r.x, r.y];
}

/** Стрелка с возможным пунктиром (для мнимых предметов и изображений). */
export function VArrow({
  x1,
  y1,
  x2,
  y2,
  color,
  width = 3.5,
  dashed = false,
  opacity = 1,
  head = 10,
}: {
  x1: number;
  y1: number;
  x2: number;
  y2: number;
  color: string;
  width?: number;
  dashed?: boolean;
  opacity?: number;
  head?: number;
}) {
  const len = Math.hypot(x2 - x1, y2 - y1);
  if (len < 1) return null;
  const ux = (x2 - x1) / len;
  const uy = (y2 - y1) / len;
  const hd = Math.min(head, len * 0.6);
  const hx = x2 - ux * hd;
  const hy = y2 - uy * hd;
  return (
    <g opacity={opacity}>
      <line x1={x1} y1={y1} x2={hx} y2={hy} stroke={color} strokeWidth={width} strokeLinecap="round" strokeDasharray={dashed ? '6 5' : undefined} />
      <path d={`M${x2} ${y2} L${hx - uy * hd * 0.55} ${hy + ux * hd * 0.55} L${hx + uy * hd * 0.55} ${hy - ux * hd * 0.55} Z`} fill={color} />
    </g>
  );
}

/** Глаз, смотрящий влево (на мнимое изображение). */
export function Eye({ x, y, opacity = 1 }: { x: number; y: number; opacity?: number }) {
  return (
    <g opacity={opacity} transform={`translate(${x} ${y})`}>
      <path d="M-15 0 Q0 -13 15 0 Q0 13 -15 0 Z" fill={C.paper} stroke={C.ink} strokeWidth={2.2} strokeLinejoin="round" />
      <circle cx={-3} cy={0} r={5.5} fill={C.volt} stroke={C.ink} strokeWidth={1.6} />
      <circle cx={-4.5} cy={-1.5} r={1.8} fill={C.paper} />
    </g>
  );
}

export const DEG = Math.PI / 180;

/** Параметры шага истории: плавный переход от значений предыдущего шага за dur секунд. */
export function storyParams(list: Record<string, number>[], beat: number, t: number, dur = 2): Record<string, number> {
  const cur = list[beat];
  if (beat === 0) return cur;
  const prev = list[beat - 1];
  const u = ease(t / dur);
  const out: Record<string, number> = {};
  for (const k of Object.keys(cur)) out[k] = lerp(prev[k] ?? cur[k], cur[k], u);
  return out;
}

/** Цвет монохроматического света по длине волны, нм (приближение Брутона), с мягким спадом к краям. */
export function wavelengthColor(nm: number): string {
  let r = 0;
  let g = 0;
  let b = 0;
  if (nm < 440) {
    r = -(nm - 440) / 60;
    b = 1;
  } else if (nm < 490) {
    g = (nm - 440) / 50;
    b = 1;
  } else if (nm < 510) {
    g = 1;
    b = -(nm - 510) / 20;
  } else if (nm < 580) {
    r = (nm - 510) / 70;
    g = 1;
  } else if (nm < 645) {
    r = 1;
    g = -(nm - 645) / 65;
  } else {
    r = 1;
  }
  let f = 1;
  if (nm < 420) f = 0.35 + (0.65 * (nm - 380)) / 40;
  else if (nm > 700) f = 0.35 + (0.65 * (780 - nm)) / 80;
  const adj = (c: number) => Math.round(255 * Math.pow(Math.max(0, c) * f, 0.8));
  return `rgb(${adj(r)},${adj(g)},${adj(b)})`;
}
