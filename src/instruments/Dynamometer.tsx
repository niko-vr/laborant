import { along, LinearTicks, type ScaleSpec } from './scale';

/**
 * Школьный динамометр, висит вертикально: (x, y) — кольцо сверху, крючок внизу.
 * Указатель опускается на `value`, Н. Возвращает координату крючка через hookY(…).
 */
export function Dynamometer({ x, y, length, spec, value, size = 1 }: { x: number; y: number; length: number; spec: ScaleSpec; value: number; size?: number }) {
  const w = 40 * size;
  const top = y + 18 * size;
  const p = top + 12 * size + along(spec, Math.max(spec.min, Math.min(spec.max * 1.04, value)), length);
  return (
    <g pointerEvents="none">
      <circle cx={x} cy={y + 6 * size} r={6 * size} fill="none" stroke="#5B6470" strokeWidth={2.4 * size} />
      <rect x={x - w / 2} y={top} width={w} height={length + 24 * size} rx={6 * size} fill="#F2F5F8" stroke="#5B6470" strokeWidth={1.6 * size} />
      <LinearTicks spec={spec} x0={x - 4 * size} y0={top + 12 * size} length={length} vertical side={-1} size={size * 0.85} />
      <line x1={x + 4 * size} x2={x + 4 * size} y1={top + 8 * size} y2={p} stroke="#9AA3AD" strokeWidth={3 * size} strokeDasharray={`${2 * size} ${2 * size}`} />
      <path d={`M${x - 6 * size} ${p} L${x + 12 * size} ${p - 4 * size} V${p + 4 * size} Z`} fill="#E5484D" />
      <text x={x + w / 2 - 3 * size} y={top + length + 20 * size} fontSize={9 * size} fontWeight={800} fill="#5B6470" textAnchor="end">
        Н
      </text>
      <line x1={x + 4 * size} x2={x + 4 * size} y1={p} y2={top + length + 30 * size} stroke="#5B6470" strokeWidth={2 * size} />
      <path d={`M${x + 4 * size} ${top + length + 30 * size} v${6 * size} a${5 * size} ${5 * size} 0 1 1 ${-8 * size} 3`} fill="none" stroke="#5B6470" strokeWidth={2.4 * size} />
    </g>
  );
}

/** Где крючок динамометра (для подвешивания груза). */
export const dynamometerHook = (y: number, length: number, size = 1) => y + 18 * size + length + 24 * size + 22 * size;
