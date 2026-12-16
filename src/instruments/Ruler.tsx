import { LinearTicks, type ScaleSpec } from './scale';

/** Деревянная линейка. Ноль — у левого (или верхнего) края рабочей части. */
export function Ruler({ x, y, length, spec, vertical = false, unit = 'см', size = 1 }: { x: number; y: number; length: number; spec: ScaleSpec; vertical?: boolean; unit?: string; size?: number }) {
  const pad = 10 * size;
  /** Хвост за последним делением — под подпись единиц, чтобы она не налезала на число. */
  const tail = 24 * size;
  const thick = 34 * size;
  return (
    <g pointerEvents="none">
      {vertical ? (
        <rect x={x} y={y - pad} width={thick} height={length + pad + tail} rx={4} fill="#F3D9A4" stroke="#B88A3E" strokeWidth={1.2} />
      ) : (
        <rect x={x - pad} y={y} width={length + pad + tail} height={thick} rx={4} fill="#F3D9A4" stroke="#B88A3E" strokeWidth={1.2} />
      )}
      <LinearTicks spec={spec} x0={x} y0={y} length={length} vertical={vertical} size={size} />
      <text
        x={vertical ? x + thick / 2 : x + length + tail - 4 * size}
        y={vertical ? y + length + tail - 6 * size : y + thick - 5 * size}
        fontSize={9 * size}
        fontWeight={800}
        fill="#8A6A2E"
        textAnchor={vertical ? 'middle' : 'end'}
      >
        {unit}
      </text>
    </g>
  );
}
