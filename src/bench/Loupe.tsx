import type { Scale } from '../data/configs';

const label = (v: number) => String(Math.round(v * 1000) / 1000).replace('.', ',');

/** Крупная шкала прибора. Цифрового значения нет: отсчёт снимает ученик. */
export function Loupe({ angle, scale }: { angle: number; scale: Scale }) {
  const cx = 170;
  const cy = 200;
  const R = 140;
  const steps = Math.round(scale.max / scale.minor);
  const ticks = [];
  for (let k = 0; k <= steps; k += 1) {
    const v = k * scale.minor;
    const a = ((-50 + (v / scale.max) * 100) * Math.PI) / 180;
    const on = (step: number) => Math.abs(v / step - Math.round(v / step)) < 1e-6;
    const major = on(scale.major);
    const mid = !major && on(scale.mid);
    const len = major ? 22 : mid ? 15 : 9;
    ticks.push(
      <line
        key={k}
        x1={cx + Math.sin(a) * R}
        y1={cy - Math.cos(a) * R}
        x2={cx + Math.sin(a) * (R - len)}
        y2={cy - Math.cos(a) * (R - len)}
        stroke="#23211E"
        strokeWidth={major ? 2.6 : mid ? 2 : 1.4}
        strokeLinecap="round"
      />,
    );
    if (major) {
      ticks.push(
        <text key={`l${k}`} x={cx + Math.sin(a) * (R - 40)} y={cy - Math.cos(a) * (R - 40) + 7} textAnchor="middle" fontSize={20} fontWeight={800} fill="#23211E">
          {label(v)}
        </text>,
      );
    }
  }
  const arc = (r: number) => {
    const a0 = (-50 * Math.PI) / 180;
    const a1 = (50 * Math.PI) / 180;
    return `M${cx + Math.sin(a0) * r} ${cy - Math.cos(a0) * r} A${r} ${r} 0 0 1 ${cx + Math.sin(a1) * r} ${cy - Math.cos(a1) * r}`;
  };
  return (
    <svg className="loupe" viewBox="0 0 340 236" role="img" aria-label={scale.unit === 'А' ? 'Шкала амперметра' : 'Шкала вольтметра'}>
      <path d={arc(R)} fill="none" stroke="#23211E" strokeWidth={1.6} />
      {ticks}
      <text x={cx + 96} y={cy - 8} textAnchor="middle" fontSize={26} fontWeight={900} fill="#23211E">
        {scale.unit === 'А' ? 'A' : 'V'}
      </text>
      <g transform={`translate(${cx} ${cy})`}>
        <g className="meter-needle" style={{ transform: `rotate(${angle}deg)` }}>
          <line y1={14} y2={-R + 4} stroke="#E5484D" strokeWidth={2.4} strokeLinecap="round" />
        </g>
      </g>
      <circle cx={cx} cy={cy} r={8} fill="#23211E" />
    </svg>
  );
}
