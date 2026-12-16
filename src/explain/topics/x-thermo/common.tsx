import { useRef } from 'react';
import type { ReactNode } from 'react';
import { C } from '../../kit';

const clampDt = (prev: number, t: number) => Math.min(0.1, t >= prev ? t - prev : t);

/** Интеграл от rate по времени сцены; не обнуляется при смене шага истории. */
export function useAccum(t: number, rate: number) {
  const r = useRef({ t: 0, v: 0 });
  if (r.current.t !== t) {
    r.current.v += rate * clampDt(r.current.t, t);
    r.current.t = t;
  }
  return r.current.v;
}

/** Плавно догоняет target; нужен, чтобы скачки параметров не рвали картинку. */
export function useSmooth(target: number, t: number, tau = 0.25) {
  const r = useRef({ t: 0, v: target });
  if (r.current.t !== t) {
    const dt = clampDt(r.current.t, t);
    r.current.v += (target - r.current.v) * (1 - Math.exp(-dt / tau));
    if (Math.abs(target - r.current.v) < 0.002 * Math.max(1, Math.abs(target))) r.current.v = target;
    r.current.t = t;
  }
  return r.current.v;
}

export const clamp = (v: number, a: number, b: number) => Math.max(a, Math.min(b, v));
export const ease = (x: number) => {
  const k = clamp(x, 0, 1);
  return k * k * (3 - 2 * k);
};

/** Треугольная волна с периодом 2: значение в [0, 1] — отражение от стенок ящика. */
export const tri = (p: number) => Math.abs((((p % 2) + 2) % 2) - 1);

function mulberry32(seed: number) {
  let a = seed;
  return () => {
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export type Mol = { ox: number; oy: number; ax: number; ay: number };

/** Детерминированный набор молекул: смещения фаз и доли скорости по осям. */
export function makeMols(n: number, seed: number): Mol[] {
  const rnd = mulberry32(seed);
  const out: Mol[] = [];
  for (let i = 0; i < n; i += 1) {
    const th = rnd() * Math.PI * 2;
    const s = 0.55 + rnd() * 0.9;
    let ax = Math.cos(th) * s;
    let ay = Math.sin(th) * s;
    if (Math.abs(ax) < 0.3) ax = ax < 0 ? -0.3 : 0.3;
    if (Math.abs(ay) < 0.3) ay = ay < 0 ? -0.3 : 0.3;
    out.push({ ox: rnd() * 2, oy: rnd() * 2, ax, ay });
  }
  return out;
}

export const molU = (m: Mol, px: number, py: number): [number, number] => [tri(m.ox + m.ax * px), tri(m.oy + m.ay * py)];

const hex = (c: string) => [1, 3, 5].map((i) => parseInt(c.slice(i, i + 2), 16));
export function mix(a: string, b: string, k: number) {
  const ca = hex(a);
  const cb = hex(b);
  const m = clamp(k, 0, 1);
  const v = ca.map((x, i) => Math.round(x + (cb[i] - x) * m));
  return `rgb(${v[0]},${v[1]},${v[2]})`;
}

const font = { fontFamily: 'Nunito, system-ui' };

/** Строка формулы из кусков разного цвета; sub — нижний индекс, over — черта сверху. */
export type Part = { s: string; c?: string; sub?: boolean; over?: boolean };
export function Formula({ x, y, parts, size = 16, anchor = 'start' }: { x: number; y: number; parts: Part[]; size?: number; anchor?: 'start' | 'middle' | 'end' }) {
  const els: ReactNode[] = [];
  let prevSub = false;
  parts.forEach((p, i) => {
    const sub = !!p.sub;
    const dy = sub && !prevSub ? size * 0.22 : !sub && prevSub ? -size * 0.22 : 0;
    prevSub = sub;
    els.push(
      <tspan key={i} dy={dy || undefined} fill={p.c ?? C.ink} fontSize={sub ? size * 0.7 : size} textDecoration={p.over ? 'overline' : undefined}>
        {p.s}
      </tspan>,
    );
  });
  return (
    <text x={x} y={y} fontWeight={800} textAnchor={anchor} style={font}>
      {els}
    </text>
  );
}

/** Узкая подпись-«плашка» для выбора варианта. */
export function Chip({ x, y, w, h = 24, active, color, children }: { x: number; y: number; w: number; h?: number; active: boolean; color: string; children: ReactNode }) {
  return (
    <g>
      <rect x={x} y={y} width={w} height={h} rx={h / 2} fill={active ? color : C.paper} stroke={active ? color : C.line} strokeWidth={2} />
      <text x={x + w / 2} y={y + h / 2 + 4.5} textAnchor="middle" fontSize={13} fontWeight={800} fill={active ? C.paper : C.muted} style={font}>
        {children}
      </text>
    </g>
  );
}
