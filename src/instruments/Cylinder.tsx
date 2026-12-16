import type { ReactNode } from 'react';
import { along, LinearTicks, type ScaleSpec } from './scale';

/**
 * Мензурка. `value` — объём жидкости (с погружённым телом), мл. Мениск вогнутый:
 * отсчёт по нижнему краю, как учат в VII классе.
 */
export function Cylinder({
  x,
  y,
  width,
  height,
  spec,
  value,
  liquid = '#9CC8F2',
  size = 1,
  children,
}: {
  x: number;
  y: number;
  width: number;
  height: number;
  spec: ScaleSpec;
  value: number;
  liquid?: string;
  size?: number;
  /** Что лежит внутри (тело на нити) — рисуется под стеклом. */
  children?: ReactNode;
}) {
  const bottom = y + height;
  const level = bottom - along(spec, Math.max(spec.min, Math.min(spec.max, value)), height);
  const men = Math.min(6 * size, width * 0.08);
  return (
    <g pointerEvents="none">
      <path d={`M${x} ${level} Q${x + width / 2} ${level + men * 2} ${x + width} ${level} V${bottom} H${x} Z`} fill={liquid} opacity={0.75} />
      {children}
      <path d={`M${x} ${y - 10 * size} V${bottom + 4 * size} Q${x} ${bottom + 10 * size} ${x + 8 * size} ${bottom + 10 * size} H${x + width - 8 * size} Q${x + width} ${bottom + 10 * size} ${x + width} ${bottom + 4 * size} V${y - 10 * size}`} fill="none" stroke="#7D8A96" strokeWidth={2 * size} />
      <rect x={x - 12 * size} y={bottom + 10 * size} width={width + 24 * size} height={6 * size} rx={3 * size} fill="#7D8A96" />
      <LinearTicks spec={spec} x0={x + 2 * size} y0={y} length={height} vertical reverse size={size * 0.85} />
      <text x={x + width - 3 * size} y={y - 2 * size} fontSize={9 * size} fontWeight={800} fill="#55606B" textAnchor="end">
        мл
      </text>
    </g>
  );
}
