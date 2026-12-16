import type { PointerEvent, ReactNode } from 'react';
import { C } from '../../kit';

export const clamp = (v: number, lo: number, hi: number) => Math.max(lo, Math.min(hi, v));

/** Плавный переход 0 → 1 (сглаженная ступенька). */
export const smooth = (u: number) => {
  const x = clamp(u, 0, 1);
  return x * x * (3 - 2 * x);
};

/** Производная smooth по u. */
export const smoothRate = (u: number) => {
  const x = clamp(u, 0, 1);
  return 6 * x * (1 - x);
};

/** Показывать ли элемент, появляющийся на шаге `from`, и с какой прозрачностью. */
export function appearance(beat: number | null, t: number, from: number, dur = 0.4) {
  if (beat === null || beat > from) return 1;
  if (beat < from) return 0;
  return Math.max(0, Math.min(1, t / dur));
}

/** Текст с бумажным ореолом — читается поверх линий и значков. */
export function Txt({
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
    <text
      x={x}
      y={y}
      fill={color}
      fontSize={size}
      fontWeight={weight}
      textAnchor={anchor}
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

/** Нижний индекс. */
export const Sub = ({ children }: { children: ReactNode }) => (
  <>
    <tspan fontSize="72%" dy="0.28em">
      {children}
    </tspan>
    <tspan dy="-0.28em">{'\u200b'}</tspan>
  </>
);

/** Заряд: круг со знаком. */
export function Charge({ x, y, sign, r = 16, opacity = 1 }: { x: number; y: number; sign: 1 | -1; r?: number; opacity?: number }) {
  const color = sign > 0 ? C.spark : C.volt;
  const k = r * 0.5;
  return (
    <g opacity={opacity}>
      <circle cx={x} cy={y} r={r} fill={color} stroke={C.ink} strokeWidth={2.5} />
      <line x1={x - k} y1={y} x2={x + k} y2={y} stroke="#fff" strokeWidth={3} strokeLinecap="round" />
      {sign > 0 && <line x1={x} y1={y - k} x2={x} y2={y + k} stroke="#fff" strokeWidth={3} strokeLinecap="round" />}
    </g>
  );
}

/** Вектор направлен «от нас» (в плоскость рисунка): крестик в кружке. */
export function IntoPage({ x, y, r = 8, color = C.violet, opacity = 1 }: { x: number; y: number; r?: number; color?: string; opacity?: number }) {
  const k = r * 0.62;
  return (
    <g opacity={opacity}>
      <circle cx={x} cy={y} r={r} fill={C.paper} stroke={color} strokeWidth={2} />
      <line x1={x - k} y1={y - k} x2={x + k} y2={y + k} stroke={color} strokeWidth={2} strokeLinecap="round" />
      <line x1={x - k} y1={y + k} x2={x + k} y2={y - k} stroke={color} strokeWidth={2} strokeLinecap="round" />
    </g>
  );
}

/** Вектор направлен «к нам» (из плоскости рисунка): точка в кружке. */
export function OutOfPage({ x, y, r = 8, color = C.violet, opacity = 1 }: { x: number; y: number; r?: number; color?: string; opacity?: number }) {
  return (
    <g opacity={opacity}>
      <circle cx={x} cy={y} r={r} fill={C.paper} stroke={color} strokeWidth={2} />
      <circle cx={x} cy={y} r={r * 0.32} fill={color} />
    </g>
  );
}

/** Координаты указателя в системе SVG-сцены. */
export function svgPoint(e: PointerEvent<SVGElement>) {
  const svg = e.currentTarget.ownerSVGElement;
  const ctm = svg?.getScreenCTM();
  if (!svg || !ctm) return null;
  const p = svg.createSVGPoint();
  p.x = e.clientX;
  p.y = e.clientY;
  const q = p.matrixTransform(ctm.inverse());
  return { x: q.x, y: q.y };
}

/** Обработчики перетаскивания: onMove получает координаты в системе сцены. */
export function dragHandlers(enabled: boolean, onMove: (x: number, y: number) => void) {
  if (!enabled) return {};
  return {
    onPointerDown: (e: PointerEvent<SVGElement>) => {
      e.currentTarget.setPointerCapture(e.pointerId);
      const p = svgPoint(e);
      if (p) onMove(p.x, p.y);
    },
    onPointerMove: (e: PointerEvent<SVGElement>) => {
      if (!e.currentTarget.hasPointerCapture(e.pointerId)) return;
      const p = svgPoint(e);
      if (p) onMove(p.x, p.y);
    },
    style: { cursor: 'grab', touchAction: 'none' as const },
  };
}

export const K_COULOMB = 9e9;
