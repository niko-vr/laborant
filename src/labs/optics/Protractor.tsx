import type { ReactNode } from 'react';

/** Транспортир: углы от нормали, без цифрового отсчёта — только шкала. */
export function Protractor({ cx, cy, r = 86, size = 1 }: { cx: number; cy: number; r?: number; size?: number }) {
  const ticks: ReactNode[] = [];
  for (let deg = 0; deg <= 90; deg += 5) {
    const a = ((90 - deg) * Math.PI) / 180;
    const major = deg % 10 === 0;
    const len = (major ? 12 : 7) * size;
    const x0 = cx + Math.cos(a) * (r - len);
    const y0 = cy - Math.sin(a) * (r - len);
    const x1 = cx + Math.cos(a) * r;
    const y1 = cy - Math.sin(a) * r;
    ticks.push(<line key={`l${deg}`} x1={x0} y1={y0} x2={x1} y2={y1} stroke="#23211E" strokeWidth={(major ? 1.4 : 0.9) * size} />);
    if (deg % 30 === 0) {
      for (const side of deg === 0 ? [1] : [1, -1]) {
        const tx = cx + side * Math.cos(a) * (r + 12 * size);
        const ty = cy - Math.sin(a) * (r + 12 * size);
        ticks.push(
          <text key={`t${deg}${side}`} x={tx} y={ty + 4 * size} fontSize={11 * size} fontWeight={700} textAnchor="middle" fill="#5B6470">
            {deg}°
          </text>,
        );
      }
    }
  }
  for (let deg = 5; deg <= 90; deg += 5) {
    const a = ((90 + deg) * Math.PI) / 180;
    const major = deg % 10 === 0;
    const len = (major ? 12 : 7) * size;
    const x0 = cx + Math.cos(a) * (r - len);
    const y0 = cy - Math.sin(a) * (r - len);
    const x1 = cx + Math.cos(a) * r;
    const y1 = cy - Math.sin(a) * r;
    ticks.push(<line key={`r${deg}`} x1={x0} y1={y0} x2={x1} y2={y1} stroke="#23211E" strokeWidth={(major ? 1.4 : 0.9) * size} opacity={0.85} />);
  }
  return (
    <g pointerEvents="none">
      <path d={`M ${cx - r} ${cy} A ${r} ${r} 0 0 1 ${cx + r} ${cy}`} fill="#F6EEDC" stroke="#B88A3E" strokeWidth={1.3 * size} />
      <line x1={cx} x2={cx} y1={cy} y2={cy - r - 6 * size} stroke="#E5484D" strokeWidth={1.6 * size} strokeDasharray="3 3" />
      {ticks}
      <circle cx={cx} cy={cy} r={3 * size} fill="#5B6470" />
    </g>
  );
}