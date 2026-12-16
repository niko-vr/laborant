/** Электронный секундомер с точностью 0,01 с. Кнопку обрабатывает стол (onPointerDown на группе). */
export function Stopwatch({ x, y, t, running, size = 1 }: { x: number; y: number; t: number; running: boolean; size?: number }) {
  const s = Math.max(0, t);
  const text = `${Math.floor(s / 60)}:${(s % 60).toFixed(2).padStart(5, '0').replace('.', ',')}`;
  return (
    <g>
      <rect x={x - 54 * size} y={y - 24 * size} width={108 * size} height={48 * size} rx={12 * size} fill="#2B2E33" />
      <rect x={x - 46 * size} y={y - 16 * size} width={92 * size} height={32 * size} rx={6 * size} fill="#C9D7B8" />
      <text x={x} y={y + 8 * size} fontSize={20 * size} fontWeight={800} fontFamily="ui-monospace, Menlo, monospace" fill="#1E2A14" textAnchor="middle">
        {text}
      </text>
      <circle cx={x + 40 * size} cy={y - 28 * size} r={6 * size} fill={running ? '#E5484D' : '#5B6470'} />
    </g>
  );
}
