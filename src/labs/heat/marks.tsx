import type { Reading } from '../types';
import { SPEED } from './creep';

/** Плашка «×N»: опыт идёт быстрее реального времени. */
export function SpeedMark({ x, y, on, speed = SPEED }: { x: number; y: number; on: boolean; speed?: number }) {
  if (!on || speed <= 1) return null;
  const label = `×${speed}`;
  const w = 18 + label.length * 11;
  return (
    <g pointerEvents="none">
      <rect x={x} y={y} width={w} height={24} rx={12} fill="#23211E" />
      <text x={x + w / 2} y={y + 16.5} textAnchor="middle" fontSize={14} fontWeight={800} fill="#F6EEDC">
        {label}
      </text>
    </g>
  );
}

/** Ключи уже записанных отсчётов — по ним e2e ждёт, пока прибор устоится. */
export function LoggedMark({ readings }: { readings: Reading[] }) {
  const text = readings.map((r) => (r.trial ? `${r.key}@${r.trial}` : r.key)).join(' ');
  return <g data-logged={text} />;
}

export function Wood() {
  return (
    <g pointerEvents="none">
      <rect x={0} y={508} width={400} height={32} fill="#E7C99A" />
      <rect x={0} y={508} width={400} height={4} fill="#D7B27A" />
    </g>
  );
}
