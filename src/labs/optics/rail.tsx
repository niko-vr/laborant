import { clamp } from '../../input/drag';
import { LinearTicks, type ScaleSpec } from '../../instruments/scale';

/** Оптическая скамья в viewBox 400×540: 0…100 см. */
export const RAIL = { x0: 36, x1: 364, y: 300, max: 100 };

export const pxPerCm = () => (RAIL.x1 - RAIL.x0) / RAIL.max;

export const cmToX = (cm: number) => RAIL.x0 + cm * pxPerCm();

export const xToCm = (x: number) => ((x - RAIL.x0) / (RAIL.x1 - RAIL.x0)) * RAIL.max;

export const RAIL_SPEC: ScaleSpec = { min: 0, max: RAIL.max, major: 10, minor: 1, mid: 5 };

export function RailTicks() {
  const w = RAIL.x1 - RAIL.x0;
  return (
    <g pointerEvents="none">
      <rect x={RAIL.x0 - 8} y={RAIL.y + 20} width={w + 16} height={22} rx={4} fill="#8A6A2E" opacity={0.35} />
      <line x1={RAIL.x0} x2={RAIL.x1} y1={RAIL.y + 32} y2={RAIL.y + 32} stroke="#23211E" strokeWidth={2} />
      <LinearTicks spec={RAIL_SPEC} x0={RAIL.x0} y0={RAIL.y + 32} length={w} size={0.85} />
    </g>
  );
}
/** Крупный вид экрана над скамьёй: видно, резкое изображение или размытое пятно. */
export function ScreenView({ spot, focused, kind, scale = 1 }: { spot: number; focused: boolean; kind: 'slit' | 'candle'; scale?: number }) {
  const blur = focused ? 0 : Math.min(14, 1.5 + spot * 1.4);
  const cx = 200;
  const cy = 150;
  const k = clamp(scale, 0.4, 2.2);
  return (
    <g pointerEvents="none">
      <text x={cx} y={58} fontSize={13} fontWeight={800} textAnchor="middle" fill="#5B6470">
        {focused ? 'На экране — резко' : 'На экране — размыто'}
      </text>
      <clipPath id={`screen-${kind}`}>
        <rect x={100} y={68} width={200} height={164} rx={10} />
      </clipPath>
      <rect x={100} y={68} width={200} height={164} rx={10} fill="#FBF7EC" stroke={focused ? '#16A34A' : '#B8AE9C'} strokeWidth={2.5} />
      <g clipPath={`url(#screen-${kind})`} filter={blur > 0.3 ? `blur(${blur}px)` : undefined} opacity={focused ? 1 : 0.8}>
        {kind === 'slit' ? (
          <rect x={cx - 4} y={cy - 46} width={8} height={92} rx={2} fill="#F2C200" />
        ) : (
          <g transform={`translate(${cx} ${cy}) scale(${k}) rotate(180)`}>
            <rect x={-6} y={-6} width={12} height={40} fill="#E9C27A" />
            <ellipse cx={0} cy={-16} rx={8} ry={14} fill="#FF9B55" />
            <ellipse cx={0} cy={-24} rx={4.5} ry={9} fill="#FFE34D" />
          </g>
        )}
      </g>
    </g>
  );
}
