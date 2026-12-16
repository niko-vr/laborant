import type { ReactNode } from 'react';

/** Палитра сцен. Вся графика объяснений берёт цвета только отсюда. */
export const C = {
  ink: '#23211E',
  ink2: '#5F5A52',
  muted: '#9A948A',
  line: '#E2D9C8',
  paper: '#FFFDF8',
  table: '#F3ECE0',
  spark: '#FF5B3A',
  volt: '#2F6BFF',
  ok: '#1FA45A',
  lamp: '#FFC53D',
  violet: '#7C5CFF',
  water: '#BFE0FF',
} as const;

/** Сцена 360×300 в условных единицах; растягивается на ширину экрана. */
export const W = 360;
export const H = 300;

export function Stage({ children, label }: { children: ReactNode; label: string }) {
  return (
    <svg className="stage" viewBox={`0 0 ${W} ${H}`} role="img" aria-label={label}>
      {children}
    </svg>
  );
}

export function Arrow({
  x1,
  y1,
  x2,
  y2,
  color = C.spark,
  width = 3,
  label,
  dx = 6,
  dy = -6,
}: {
  x1: number;
  y1: number;
  x2: number;
  y2: number;
  color?: string;
  width?: number;
  label?: string;
  dx?: number;
  dy?: number;
}) {
  const len = Math.hypot(x2 - x1, y2 - y1);
  if (len < 1) return null;
  const ux = (x2 - x1) / len;
  const uy = (y2 - y1) / len;
  const head = Math.min(10, len * 0.5);
  const hx = x2 - ux * head;
  const hy = y2 - uy * head;
  return (
    <g>
      <line x1={x1} y1={y1} x2={hx} y2={hy} stroke={color} strokeWidth={width} strokeLinecap="round" />
      <path d={`M${x2} ${y2} L${hx - uy * head * 0.55} ${hy + ux * head * 0.55} L${hx + uy * head * 0.55} ${hy - ux * head * 0.55} Z`} fill={color} />
      {label && (
        <Label x={x2 + dx} y={y2 + dy} color={color}>
          {label}
        </Label>
      )}
    </g>
  );
}

export function Label({
  x,
  y,
  children,
  color = C.ink,
  size = 14,
  anchor = 'start',
  weight = 800,
}: {
  x: number;
  y: number;
  children: ReactNode;
  color?: string;
  size?: number;
  anchor?: 'start' | 'middle' | 'end';
  weight?: number;
}) {
  return (
    <text x={x} y={y} fill={color} fontSize={size} fontWeight={weight} textAnchor={anchor} style={{ fontFamily: 'Nunito, system-ui' }}>
      {children}
    </text>
  );
}

/** Подпись-значение в углу сцены: «v = 3,2 м/с». */
export function Readout({ x, y, children, color = C.ink }: { x: number; y: number; children: ReactNode; color?: string }) {
  return (
    <g>
      <Label x={x} y={y} color={color} size={15}>
        {children}
      </Label>
    </g>
  );
}

export const num = (v: number, digits = 1) => v.toFixed(digits).replace('.', ',').replace(/^-/, '−');

/**
 * Маленький график. Точки в единицах графика; x от 0 до xMax, y от yMin до yMax.
 * Рисуется в прямоугольнике (x, y, w, h) сцены.
 */
export function Graph({
  x,
  y,
  w,
  h,
  xMax,
  yMin,
  yMax,
  series,
  xLabel,
  yLabel,
  cursor,
}: {
  x: number;
  y: number;
  w: number;
  h: number;
  xMax: number;
  yMin: number;
  yMax: number;
  series: { points: [number, number][]; color?: string; dashed?: boolean }[];
  xLabel: string;
  yLabel: string;
  /** Вертикальная метка текущего момента. */
  cursor?: number;
}) {
  const px = (v: number) => x + (v / xMax) * w;
  const py = (v: number) => y + h - ((v - yMin) / (yMax - yMin)) * h;
  const zeroY = yMin < 0 && yMax > 0 ? py(0) : y + h;
  return (
    <g>
      <line x1={x} y1={zeroY} x2={x + w + 6} y2={zeroY} stroke={C.ink2} strokeWidth={1.5} />
      <line x1={x} y1={y + h} x2={x} y2={y - 6} stroke={C.ink2} strokeWidth={1.5} />
      <Label x={x + w + 4} y={zeroY + 14} size={11} color={C.ink2} anchor="end">
        {xLabel}
      </Label>
      <Label x={x + 4} y={y - 8} size={11} color={C.ink2}>
        {yLabel}
      </Label>
      {series.map((s, i) =>
        s.points.length > 1 ? (
          <polyline
            key={i}
            points={s.points.map(([a, b]) => `${px(a)},${py(Math.max(yMin, Math.min(yMax, b)))}`).join(' ')}
            fill="none"
            stroke={s.color ?? C.volt}
            strokeWidth={2.4}
            strokeDasharray={s.dashed ? '5 5' : undefined}
            strokeLinejoin="round"
          />
        ) : null,
      )}
      {cursor !== undefined && <line x1={px(cursor)} x2={px(cursor)} y1={y} y2={y + h} stroke={C.muted} strokeDasharray="3 4" />}
    </g>
  );
}

/** Плавное появление элемента по времени шага: 0 → 1 за dur секунд после delay. */
export const fadeIn = (t: number, delay = 0, dur = 0.4) => Math.max(0, Math.min(1, (t - delay) / dur));
