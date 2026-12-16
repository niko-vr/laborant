import type { ReactNode } from 'react';
import { LinearTicks, type ScaleSpec } from '../../instruments/scale';

/** Стальной шарик: плоский блик, без градиентов. */
export function Ball({ x, y, r = 13, fill = '#D5DDE6', stroke = '#5B6470' }: { x: number; y: number; r?: number; fill?: string; stroke?: string }) {
  return (
    <g pointerEvents="none">
      <ellipse cx={x} cy={y + r * 0.85} rx={r * 0.72} ry={r * 0.22} fill="#23211E" opacity={0.13} />
      <circle cx={x} cy={y} r={r} fill={fill} stroke={stroke} strokeWidth={1.5} />
      <circle cx={x - r * 0.32} cy={y - r * 0.34} r={r * 0.26} fill="#fff" opacity={0.9} />
    </g>
  );
}

/** Желоб: две рельсы и светлое дно. */
export function Groove({ x1, y1, x2, y2, width = 20 }: { x1: number; y1: number; x2: number; y2: number; width?: number }) {
  const dx = x2 - x1;
  const dy = y2 - y1;
  const L = Math.hypot(dx, dy) || 1;
  const px = -dy / L;
  const py = dx / L;
  const w = width / 2;
  const side = (k: number, x: number, y: number) => `${x + px * k} ${y + py * k}`;
  return (
    <g pointerEvents="none">
      <polygon points={`${side(w, x1, y1)} ${side(w, x2, y2)} ${side(-w, x2, y2)} ${side(-w, x1, y1)}`} fill="#F3D9A4" stroke="#C4A574" strokeWidth={1} />
      <line x1={x1 + px * (w - 1.5)} y1={y1 + py * (w - 1.5)} x2={x2 + px * (w - 1.5)} y2={y2 + py * (w - 1.5)} stroke="#8A6A2E" strokeWidth={2.4} strokeLinecap="round" />
      <line x1={x1 - px * (w - 1.5)} y1={y1 - py * (w - 1.5)} x2={x2 - px * (w - 1.5)} y2={y2 - py * (w - 1.5)} stroke="#8A6A2E" strokeWidth={2.4} strokeLinecap="round" />
    </g>
  );
}

/** Ножки штатива под концами желоба. */
export function Legs({ x1, y1, x2, y2, floor }: { x1: number; y1: number; x2: number; y2: number; floor: number }) {
  return (
    <g pointerEvents="none">
      <rect x={x1 - 5} y={y1} width={10} height={Math.max(8, floor - y1)} rx={2} fill="#7D8590" />
      <rect x={x2 - 5} y={y2} width={10} height={Math.max(8, floor - y2)} rx={2} fill="#7D8590" />
      <rect x={x1 - 22} y={floor} width={44} height={9} rx={3} fill="#4A4F57" />
      <rect x={x2 - 22} y={floor} width={44} height={9} rx={3} fill="#4A4F57" />
    </g>
  );
}

/** Плашка с показанием, которое уже снял прибор (время круга, отрезка). */
export function Pill({ x, y, text }: { x: number; y: number; text: string }) {
  const w = Math.max(46, 14 + text.length * 7.1);
  return (
    <g pointerEvents="none">
      <rect x={x - w / 2} y={y - 11} width={w} height={20} rx={6} fill="#2B2E33" />
      <text x={x} y={y + 4} fontSize={11} fontWeight={800} fill="#E7F2D3" textAnchor="middle" fontFamily="ui-monospace, Menlo, monospace">
        {text}
      </text>
    </g>
  );
}

/** Линейка с нулём внизу, если reverse. Общая линейка прибора ноль рисует сверху. */
export function WoodScale({ x, y, length, spec, vertical = false, reverse = false, side = 1, unit = 'см', size = 1 }: { x: number; y: number; length: number; spec: ScaleSpec; vertical?: boolean; reverse?: boolean; side?: 1 | -1; unit?: string; size?: number }) {
  const pad = 10 * size;
  const tail = 22 * size;
  const thick = 34 * size;
  return (
    <g pointerEvents="none">
      {vertical ? (
        <rect x={side < 0 ? x - thick : x} y={y - pad} width={thick} height={length + pad + tail} rx={4} fill="#F3D9A4" stroke="#B88A3E" strokeWidth={1.2} />
      ) : (
        <rect x={x - pad} y={y} width={length + pad + tail} height={thick} rx={4} fill="#F3D9A4" stroke="#B88A3E" strokeWidth={1.2} />
      )}
      <LinearTicks spec={spec} x0={x} y0={y} length={length} vertical={vertical} reverse={reverse} side={side} size={size} />
      <text x={vertical ? x + side * (thick / 2) : x + length + tail - 4 * size} y={vertical ? y + length + tail - 4 * size : y + thick - 5 * size} fontSize={9 * size} fontWeight={800} fill="#8A6A2E" textAnchor={vertical ? 'middle' : 'end'}>
        {unit}
      </text>
    </g>
  );
}

/** Лёгкая тряска сцены в момент удара. Секундомер сюда не класть — цифры должны стоять. */
export function Shake({ amp, children }: { amp: number; children: ReactNode }) {
  if (!amp) return <g>{children}</g>;
  const x = (amp * 5).toFixed(2);
  const y = (amp * 1.6).toFixed(2);
  return <g transform={`translate(${x} ${y})`}>{children}</g>;
}
