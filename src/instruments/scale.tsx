import type { ReactNode } from 'react';

export type ScaleSpec = {
  min: number;
  max: number;
  /** Цена деления. */
  minor: number;
  /** Подписанные деления. */
  major: number;
  /** Удлинённые штрихи между подписями (по умолчанию — половина major). */
  mid?: number;
};

const on = (v: number, step: number) => Math.abs(v / step - Math.round(v / step)) < 1e-6;
export const num = (v: number) => String(Math.round(v * 1000) / 1000).replace('.', ',').replace('-', '−');

export const INK = '#23211E';

/**
 * Линейная шкала: штрихи от `from` до `to` вдоль оси. Длинные штрихи — major (с подписью), средние — mid.
 * `side` — в какую сторону от оси идут штрихи (1 или −1), подписи — дальше штрихов.
 */
export function LinearTicks({
  spec,
  x0,
  y0,
  length,
  vertical = false,
  reverse = false,
  side = 1,
  size = 1,
  labels = true,
  color = INK,
}: {
  spec: ScaleSpec;
  x0: number;
  y0: number;
  length: number;
  vertical?: boolean;
  /** Для вертикальной шкалы: ноль внизу (как у мензурки и термометра). */
  reverse?: boolean;
  side?: 1 | -1;
  size?: number;
  labels?: boolean;
  color?: string;
}) {
  const { min, max, minor, major } = spec;
  const mid = spec.mid ?? major / 2;
  const n = Math.round((max - min) / minor);
  const out: ReactNode[] = [];
  for (let k = 0; k <= n; k += 1) {
    const v = min + k * minor;
    const f = (v - min) / (max - min);
    const along = (reverse ? 1 - f : f) * length;
    const isMajor = on(v - min, major) || on(v, major);
    const isMid = !isMajor && (on(v, mid) || on(v - min, mid));
    const len = (isMajor ? 12 : isMid ? 8 : 5) * size;
    const w = (isMajor ? 1.6 : 1.1) * size;
    if (vertical) {
      const y = y0 + along;
      out.push(<line key={k} x1={x0} x2={x0 + side * len} y1={y} y2={y} stroke={color} strokeWidth={w} />);
      if (isMajor && labels)
        out.push(
          <text key={`t${k}`} x={x0 + side * (len + 4 * size)} y={y + 4 * size} fontSize={11 * size} fontWeight={700} fill={color} textAnchor={side > 0 ? 'start' : 'end'}>
            {num(v)}
          </text>,
        );
    } else {
      const x = x0 + along;
      out.push(<line key={k} x1={x} x2={x} y1={y0} y2={y0 + side * len} stroke={color} strokeWidth={w} />);
      if (isMajor && labels)
        out.push(
          <text key={`t${k}`} x={x} y={y0 + side * (len + 11 * size) + (side < 0 ? 0 : 0)} fontSize={11 * size} fontWeight={700} fill={color} textAnchor="middle">
            {num(v)}
          </text>,
        );
    }
  }
  return <g pointerEvents="none">{out}</g>;
}

/** Где на шкале длиной length стоит значение v. */
export const along = (spec: ScaleSpec, v: number, length: number, reverse = false) => {
  const f = (v - spec.min) / (spec.max - spec.min);
  return (reverse ? 1 - f : f) * length;
};
