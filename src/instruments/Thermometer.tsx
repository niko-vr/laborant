import { along, LinearTicks, type ScaleSpec } from './scale';

/** Жидкостный термометр: столбик растёт от шарика вверх. */
export function Thermometer({ x, y, height, spec, value, size = 1 }: { x: number; y: number; height: number; spec: ScaleSpec; value: number; size?: number }) {
  const w = 12 * size;
  const bulb = 11 * size;
  const top = y;
  const bottom = y + height;
  const level = bottom - along(spec, Math.max(spec.min, Math.min(spec.max, value)), height);
  return (
    <g pointerEvents="none">
      <rect x={x - w / 2 - 14 * size} y={top - 28 * size} width={w + 48 * size} height={height + 42 * size + bulb} rx={8 * size} fill="#FBF8F2" stroke="#D9CFBF" strokeWidth={1.2} />
      <rect x={x - w / 2} y={top - 8 * size} width={w} height={height + 12 * size} rx={w / 2} fill="#fff" stroke="#9AA3AD" strokeWidth={1.4} />
      <circle cx={x} cy={bottom + bulb * 0.7} r={bulb} fill="#E5484D" stroke="#B83A3E" strokeWidth={1.2} />
      <rect x={x - 2.6 * size} y={level} width={5.2 * size} height={bottom - level + bulb * 0.4} fill="#E5484D" />
      <LinearTicks spec={spec} x0={x + w / 2 + 2 * size} y0={top} length={height} vertical reverse size={size * 0.9} />
      <text x={x + w / 2 + 28 * size} y={top - 15 * size} fontSize={10 * size} fontWeight={800} fill="#6B655C" textAnchor="end">
        °C
      </text>
    </g>
  );
}
