import { useMemo, type ReactNode } from 'react';
import { along, LinearTicks, type ScaleSpec } from '../../instruments/scale';

/** Уровень жидкости: ноль внизу, значение `value` — по нижнему краю мениска. */
export function levelY(y: number, h: number, spec: ScaleSpec, value: number) {
  return y + h - along(spec, value, h);
}

/**
 * Мензурка. Нижняя точка мениска стоит ровно на делении `value`
 * (отсчёт в VII классе снимают по нижнему краю).
 */
export function Beaker({
  x,
  y,
  w,
  h,
  spec,
  value,
  tick = 1,
  children,
}: {
  x: number;
  y: number;
  w: number;
  h: number;
  spec: ScaleSpec;
  value: number;
  tick?: number;
  children?: ReactNode;
}) {
  const bottom = y + h;
  const level = levelY(y, h, spec, value);
  const climb = 6;
  const left = x + 4;
  const right = x + w - 4;
  const mid = (left + right) / 2;
  const ticks = useMemo(
    () => <LinearTicks spec={spec} x0={x + w + 2} y0={y} length={h} vertical reverse size={tick} />,
    [spec, x, w, y, h, tick],
  );
  const glass = `M${x + 1.2} ${y - 8} V${bottom} Q${x + 1.2} ${bottom + 10} ${x + 12} ${bottom + 10} H${x + w - 12} Q${x + w - 1.2} ${bottom + 10} ${x + w - 1.2} ${bottom} V${y - 8} Z`;
  return (
    <g pointerEvents="none">
      <path d={glass} fill="#F4F8FB" />
      <path
        d={`M${left} ${level - climb} Q${mid} ${level + climb} ${right} ${level - climb} L${right} ${bottom - 2} Q${mid} ${bottom + 6} ${left} ${bottom - 2} Z`}
        fill="#9CC8F2"
        opacity={0.9}
      />
      {children}
      <path
        d={`M${x} ${y - 12} V${bottom} Q${x} ${bottom + 12} ${x + 12} ${bottom + 12} H${x + w - 12} Q${x + w} ${bottom + 12} ${x + w} ${bottom} V${y - 12}`}
        fill="none"
        stroke="#7D8A96"
        strokeWidth={2.2}
      />
      <path d={`M${x - 6} ${y - 12} h${w + 12}`} stroke="#7D8A96" strokeWidth={3} strokeLinecap="round" />
      <path d={`M${left} ${level - climb} Q${mid} ${level + climb} ${right} ${level - climb}`} fill="none" stroke="#2C6E9E" strokeWidth={1.7} />
      <rect x={x - 10} y={bottom + 12} width={w + 20} height={8} rx={3} fill="#7D8A96" />
      {ticks}
      <text x={x + 12} y={y + 16} fontSize={12 * tick} fontWeight={800} fill="#55606B">
        мл
      </text>
    </g>
  );
}

/** Деревянный брусок. */
export function Block({ x, y, w, h }: { x: number; y: number; w: number; h: number }) {
  return (
    <g pointerEvents="none">
      <rect x={x} y={y} width={w} height={h} rx={4} fill="#E7C99A" stroke="#8A6A2E" strokeWidth={1.6} />
      <line x1={x + 8} x2={x + w - 8} y1={y + h * 0.38} y2={y + h * 0.38} stroke="#C9A66B" strokeWidth={1.3} />
      <line x1={x + 8} x2={x + w - 8} y1={y + h * 0.68} y2={y + h * 0.68} stroke="#C9A66B" strokeWidth={1.3} />
    </g>
  );
}

/** Металлический цилиндр (вид сбоку). */
export function Rod({ cx, top, w, h }: { cx: number; top: number; w: number; h: number }) {
  const x = cx - w / 2;
  return (
    <g pointerEvents="none">
      <rect x={x} y={top + 5} width={w} height={Math.max(8, h - 5)} rx={5} fill="#8E99A4" stroke="#5B6470" strokeWidth={1.5} />
      <ellipse cx={cx} cy={top + 6} rx={w / 2} ry={6} fill="#D5DCE2" stroke="#5B6470" strokeWidth={1.4} />
    </g>
  );
}

/** Тонкая красная линия отсчёта — без числа, только место, которое читают. */
export function ReadingLine({ x, y1, y2 }: { x: number; y1: number; y2: number }) {
  return <line x1={x} x2={x} y1={y1} y2={y2} stroke="#E5484D" strokeWidth={1.7} pointerEvents="none" />;
}
