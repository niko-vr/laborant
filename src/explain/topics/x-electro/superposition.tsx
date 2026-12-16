import type { ReactNode } from 'react';
import { Arrow, C, fadeIn, num, Stage } from '../../kit';
import { MathText } from '../../math';
import type { Explainer, SceneProps } from '../../types';
import { Charge, clamp, dragHandlers, Txt } from './common';

const C1 = { x: 130, y: 190 };
const C2 = { x: 230, y: 190 };
const MIN_DIST = 62;
const NC_PER_PX = 64;
const BOX = { x0: 26, x1: 334, y0: 44, y1: 276 };

const radiusOf = (q: number) => 11 + 2 * Math.abs(q);

function keepAway(x: number, y: number) {
  let nx = clamp(x, 30, 330);
  let ny = clamp(y, 100, 250);
  for (const c of [C1, C2]) {
    const d = Math.hypot(nx - c.x, ny - c.y);
    if (d < MIN_DIST) {
      const k = d < 1e-6 ? 0 : MIN_DIST / d;
      nx = c.x + (d < 1e-6 ? MIN_DIST : (nx - c.x) * k);
      ny = c.y + (d < 1e-6 ? 0 : (ny - c.y) * k);
    }
  }
  return { x: Math.round(nx), y: Math.round(ny) };
}

function Scene({ params, t, beat, setParam }: SceneProps) {
  const { q1, q2, px, py, e1on, e2on, sum } = params;
  const free = beat === null;
  const p = keepAway(px, py);

  const field = (q: number, c: { x: number; y: number }) => {
    const dx = p.x - c.x;
    const dy = p.y - c.y;
    const r2 = dx * dx + dy * dy;
    const k = (9e6 * q) / (r2 * Math.sqrt(r2));
    return { x: k * dx, y: k * dy };
  };
  const e1 = field(q1, C1);
  const e2 = field(q2, C2);
  const e = { x: e1.x + e2.x, y: e1.y + e2.y };
  const mag = (v: { x: number; y: number }) => Math.hypot(v.x, v.y);

  let fit = 1;
  for (const v of [e1, e2, e]) {
    const dx = v.x / NC_PER_PX;
    const dy = v.y / NC_PER_PX;
    if (dx > 0) fit = Math.min(fit, (BOX.x1 - p.x) / dx);
    if (dx < 0) fit = Math.min(fit, (BOX.x0 - p.x) / dx);
    if (dy > 0) fit = Math.min(fit, (BOX.y1 - p.y) / dy);
    if (dy < 0) fit = Math.min(fit, (BOX.y0 - p.y) / dy);
  }
  for (const [v, c, q] of [
    [e1, C1, q1],
    [e2, C2, q2],
  ] as const) {
    if (q < 0) {
      const room = Math.hypot(p.x - c.x, p.y - c.y) - radiusOf(q) - 8;
      fit = Math.min(fit, (room * NC_PER_PX) / mag(v));
    }
  }
  const s = Math.max(0.05, Math.min(1, fit)) / NC_PER_PX;
  const tip = (v: { x: number; y: number }) => ({ x: p.x + v.x * s, y: p.y + v.y * s });
  const t1 = tip(e1);
  const t2 = tip(e2);
  const te = tip(e);

  const a1 = free || e1on > 0 ? (free ? 1 : fadeIn(t, 0, 0.45)) : 0;
  const a2 = free || e2on > 0 ? (free ? 1 : fadeIn(t, 0, 0.45)) : 0;
  const a3 = free || sum > 0 ? (free ? 1 : fadeIn(t, 0, 0.45)) : 0;
  const showEq = free || sum > 0;
  const probe = free || params.probe > 0;

  const tag = (v: { x: number; y: number }, pt: { x: number; y: number }, tex: string, color: string) => {
    const m = mag(v) * s;
    if (m < 8) return null;
    const ux = (v.x * s) / m;
    const uy = (v.y * s) / m;
    const candidates = [
      { x: pt.x + ux * 13, y: pt.y + uy * 13 + 5 },
      { x: p.x + ux * m * 0.6 - uy * 13, y: p.y + uy * m * 0.6 + ux * 13 + 5 },
      { x: p.x + ux * m * 0.6 + uy * 13, y: p.y + uy * m * 0.6 - ux * 13 + 5 },
    ];
    const clear = (c: { x: number; y: number }) =>
      [
        [C1, q1],
        [C2, q2],
      ].every(([ch, q]) => Math.hypot(c.x - (ch as typeof C1).x, c.y - 5 - (ch as typeof C1).y) > radiusOf(q as number) + 10);
    const at = candidates.find(clear) ?? candidates[0];
    return <MathText x={at.x} y={at.y} anchor="middle" color={color} size={14} tex={tex} />;
  };

  const drag = dragHandlers(free, (x, y) => {
    const np = keepAway(x, y);
    setParam('px', np.x);
    setParam('py', np.y);
  });

  return (
    <Stage label="Поле двух зарядов в точке P">
      {showEq && (
        <MathText halo x={14} y={26} size={15} tex={"\\vec{E} = \\vec{E}_1 + \\vec{E}_2"} />
      )}
      {probe && (
        <>
          <circle cx={19} cy={43} r={5} fill={C.lamp} stroke={C.ink} strokeWidth={1.5} />
          <Txt x={30} y={47} size={12} color={C.ink2}>
            пробный заряд q₀
          </Txt>
        </>
      )}

      <Charge x={C1.x} y={C1.y} sign={q1 > 0 ? 1 : -1} r={radiusOf(q1)} opacity={q1 === 0 ? 0.15 : 1} />
      <Charge x={C2.x} y={C2.y} sign={q2 > 0 ? 1 : -1} r={radiusOf(q2)} opacity={q2 === 0 ? 0.15 : 1} />
      <MathText x={C1.x} y={C1.y + radiusOf(q1) + 17} anchor="middle" size={12} color={C.ink2} tex="q_1" />
      <MathText x={C2.x} y={C2.y + radiusOf(q2) + 17} anchor="middle" size={12} color={C.ink2} tex="q_2" />

      {a3 > 0 && (
        <g opacity={a3} stroke={C.muted} strokeWidth={2} strokeDasharray="4 4" strokeLinecap="round">
          <line x1={t1.x} y1={t1.y} x2={te.x} y2={te.y} />
          <line x1={t2.x} y1={t2.y} x2={te.x} y2={te.y} />
        </g>
      )}

      {a1 > 0 && mag(e1) * s >= 3 && (
        <g opacity={a1}>
          <Arrow x1={p.x} y1={p.y} x2={t1.x} y2={t1.y} color={C.spark} />
          {tag(e1, t1, 'E_1', C.spark)}
        </g>
      )}
      {a2 > 0 && mag(e2) * s >= 3 && (
        <g opacity={a2}>
          <Arrow x1={p.x} y1={p.y} x2={t2.x} y2={t2.y} color={C.volt} />
          {tag(e2, t2, 'E_2', C.volt)}
        </g>
      )}
      {a3 > 0 && mag(e) * s >= 3 && (
        <g opacity={a3}>
          <Arrow x1={p.x} y1={p.y} x2={te.x} y2={te.y} color={C.ok} width={4} />
          {tag(e, te, 'E', C.ok)}
        </g>
      )}

      <g {...drag}>
        {free && <circle cx={p.x} cy={p.y} r={20} fill="transparent" />}
        <circle cx={p.x} cy={p.y} r={7} fill={C.lamp} stroke={C.ink} strokeWidth={2.5} />
      </g>
      <MathText x={p.x - 11} y={p.y + 20} size={13} anchor="end" tex="P" />

      {free && (
        <>
          <Readout3 y={254} color={C.spark}>
            E₁ = {num(mag(e1) / 1000, 1)} кН/Кл
          </Readout3>
          <Readout3 y={272} color={C.volt}>
            E₂ = {num(mag(e2) / 1000, 1)} кН/Кл
          </Readout3>
          <Readout3 y={290} color={C.ok}>
            E = {num(mag(e) / 1000, 1)} кН/Кл
          </Readout3>
          <Txt x={346} y={286} anchor="end" size={11} color={C.muted} weight={700}>
            тяни точку P
          </Txt>
        </>
      )}
    </Stage>
  );
}

function Readout3({ y, color, children }: { y: number; color: string; children: ReactNode }) {
  return (
    <Txt x={14} y={y} size={14} color={color}>
      {children}
    </Txt>
  );
}

const ON = { probe: 1, e1on: 1, e2on: 1, sum: 1 };

export const superposition: Explainer = {
  id: 'x-superposition',
  grade: 'X',
  theme: 3,
  title: 'Принцип суперпозиции электростатических полей',
  initial: { q1: 2, q2: 2, px: 200, py: 120, ...ON },
  glossary: {
    E_1: { name: 'напряжённость поля первого заряда', unit: 'В/м' },
    E_2: { name: 'напряжённость поля второго заряда', unit: 'В/м' },
    q_0: { name: 'пробный точечный заряд', unit: 'Кл' },
    q_1: { name: 'первый неподвижный заряд', unit: 'Кл' },
    q_2: { name: 'второй неподвижный заряд', unit: 'Кл' },
    P: { name: 'точка, в которой ищем поле' },
  },
  beats: [
    {
      chapter: 'явление',
      caption: 'Два заряда создают в пространстве электрическое поле — оно действует на другие заряды на расстоянии.',
      params: { q1: 2, q2: 2, px: 200, py: 120, probe: 0, e1on: 0, e2on: 0, sum: 0 },
    },
    {
      chapter: 'явление',
      caption: 'В точку P помещаем маленький положительный заряд q₀ — по отклонению силы узнаем, куда направлено поле.',
      params: { q1: 2, q2: 2, px: 200, py: 120, probe: 1, e1on: 0, e2on: 0, sum: 0 },
    },
    {
      chapter: 'просто',
      caption: 'Первый заряд один создал бы в точке P поле E₁ — стрелка направлена от положительного заряда.',
      params: { q1: 2, q2: 2, px: 200, py: 120, probe: 1, e1on: 1, e2on: 0, sum: 0 },
    },
    {
      chapter: 'просто',
      caption: 'Второй заряд даёт своё поле E₂. Как если бы первого не было — каждый источник считаем отдельно.',
      params: { q1: 2, q2: 2, px: 200, py: 120, probe: 1, e1on: 1, e2on: 1, sum: 0 },
    },
    {
      chapter: 'просто',
      caption: 'Реальное поле — сумма векторов: складываем E₁ и E₂ по правилу параллелограмма.',
      params: { q1: 2, q2: 2, px: 200, py: 120, probe: 1, e1on: 1, e2on: 1, sum: 1 },
    },
    {
      chapter: 'формула',
      kind: 'formula',
      caption: 'Принцип суперпозиции: поле нескольких зарядов — векторная сумма полей каждого заряда в отдельности.',
      formula: '\\vec{E} = \\vec{E}_1 + \\vec{E}_2',
      hl: ['E', 'E_1', 'E_2'],
      params: { q1: 2, q2: -2, px: 200, py: 120, ...ON },
    },
    {
      chapter: 'формула',
      kind: 'formula',
      caption: 'Поле точечного заряда направлено от «+» или к «−», а модуль убывает с расстоянием.',
      formula: 'E = k\\dfrac{|q|}{r^2}',
      hl: ['E', 'k', 'q', 'r'],
      params: { q1: 3, q2: -1, px: 180, py: 140, ...ON },
    },
    {
      chapter: 'пример',
      kind: 'example',
      caption: 'Два одинаковых положительных заряда по 2 нКл. Найдём модуль поля в точке на равном расстоянии 0,2 м от обоих.',
      given: ['q_1 = q_2 = 2 \\cdot 10^{-9}\\ \\text{Кл}', 'r_1 = r_2 = 0{,}2\\ \\text{м}', 'k = 9 \\cdot 10^9\\ \\text{Н·м}^2/\\text{Кл}^2'],
      steps: [
        'E_1 = E_2 = k|q|/r^2 = 9 \\cdot 10^9 \\cdot 2 \\cdot 10^{-9} / 0{,}04 = 450\\ \\text{В/м}',
        'В симметричной точке векторы E₁ и E₂ перпендикулярны: угол 90°',
        'E = \\sqrt{E_1^2 + E_2^2} = \\sqrt{2} \\cdot 450 \\approx 640\\ \\text{В/м}',
      ],
      params: { q1: 2, q2: 2, px: 200, py: 120, ...ON },
    },
    {
      chapter: 'главное',
      kind: 'summary',
      caption: 'Суперпозиция полей — кратко.',
      points: [
        'Поле каждого заряда считаем так, будто остальных нет.',
        'Полное поле: $\\vec{E} = \\vec{E}_1 + \\vec{E}_2$ — складываем векторы (для большего числа зарядов — так же).',
        'От положительного заряда E направлено от него, к отрицательному — к нему.',
        'В другой точке те же заряды дают другие $\\vec{E}_1$, $\\vec{E}_2$ и другую сумму.',
      ],
      params: { q1: 2, q2: -2, px: 170, py: 250, ...ON },
    },
  ],
  quiz: [
    {
      q: 'В точке P поле E₁ направлено вправо, E₂ — вверх, модули равны. Куда направлено E?',
      options: ['Вправо вверх по диагонали', 'Влево вниз', 'Только вправо'],
      correct: 0,
      why: 'Векторная сумма перпендикулярных равных векторов идёт под углом 45° к каждому — вправо и вверх.',
    },
    {
      q: 'У отрицательного заряда вектор E в точке рядом направлен…',
      options: ['От заряда', 'К заряду', 'По касательной к окружности'],
      correct: 1,
      why: 'Напряжённость поля отрицательного заряда в каждой точке направлена к самому заряду.',
    },
    {
      q: 'Один из зарядов убрали. Что случится с полем второго заряда в точке P?',
      options: ['Исчезнет', 'Не изменится', 'Увеличится вдвое'],
      correct: 1,
      why: 'По суперпозиции поле каждого источника не зависит от наличия других зарядов.',
    },
  ],
  controls: [
    { key: 'q1', label: 'Заряд $q_1$', min: -3, max: 3, step: 1, unit: 'нКл', digits: 0 },
    { key: 'q2', label: 'Заряд $q_2$', min: -3, max: 3, step: 1, unit: 'нКл', digits: 0 },
    { key: 'px', label: 'Точка P: влево — вправо', min: 30, max: 330, step: 5, digits: 0 },
  ],
  Scene,
};