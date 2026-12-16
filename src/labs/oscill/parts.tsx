import { Stopwatch } from '../../instruments/Stopwatch';

/** Штатив: стойка, лапка на высоте armY и перекладина до точки подвеса. */
export function Retort({ rodX, armY, x1, x2, baseY = 508 }: { rodX: number; armY: number; x1: number; x2: number; baseY?: number }) {
  const left = Math.min(x1, x2);
  return (
    <g pointerEvents="none">
      <rect x={rodX - 62} y={baseY} width={124} height={14} rx={4} fill="#4A4F57" />
      <rect x={rodX - 5} y={26} width={10} height={baseY - 24} rx={3} fill="#7D8590" />
      <rect x={left} y={armY - 5} width={Math.abs(x2 - x1)} height={10} rx={3} fill="#7D8590" />
      <rect x={rodX - 13} y={armY - 11} width={26} height={22} rx={4} fill="#4A4F57" />
    </g>
  );
}

export function Clamp({ x, y }: { x: number; y: number }) {
  return (
    <g pointerEvents="none">
      <rect x={x - 16} y={y - 8} width={32} height={16} rx={4} fill="#4A4F57" />
      <rect x={x - 6} y={y - 3} width={12} height={6} rx={2} fill="#FF5B3A" />
      <circle cx={x} cy={y + 7} r={3} fill="#23211E" />
    </g>
  );
}

export function Bob({ x, y, r, label, fill = '#A7AFB8' }: { x: number; y: number; r: number; label?: string; fill?: string }) {
  return (
    <g pointerEvents="none">
      <circle cx={x} cy={y} r={r} fill={fill} stroke="#5B6470" strokeWidth={1.6} />
      <circle cx={x - r * 0.28} cy={y - r * 0.32} r={r * 0.18} fill="#fff" opacity={0.35} />
      {label && (
        <text x={x} y={y + 4} fontSize={Math.min(12, r)} fontWeight={800} textAnchor="middle" fill="#2B2E33">
          {label}
        </text>
      )}
    </g>
  );
}

/** Секундомер и маленький счётчик законченных колебаний — как в прежней комнате. */
export function WatchBlock({ x, y, t, running, count }: { x: number; y: number; t: number; running: boolean; count: number }) {
  return (
    <g data-count={count} data-running={running ? '1' : '0'}>
      <Stopwatch x={x} y={y} t={t} running={running} />
      <text x={x} y={y + 40} fontSize={12} fontWeight={800} textAnchor="middle" fill="#5B6470">
        кол. {count}
      </text>
    </g>
  );
}

export function Coil({ x, y0, y1 }: { x: number; y0: number; y1: number }) {
  const n = 12;
  const span = Math.max(24, y1 - y0 - 16);
  const h = span / n;
  let d = `M${x} ${y0} v8`;
  for (let i = 0; i < n; i += 1) d += ` l${i % 2 ? -13 : 13} ${h / 2} l${i % 2 ? 13 : -13} ${h / 2}`;
  d += ' v8';
  return <path d={d} fill="none" stroke="#5B6470" strokeWidth={2.2} strokeLinejoin="round" pointerEvents="none" />;
}
