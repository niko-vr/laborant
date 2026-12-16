import type { PointerEvent } from 'react';
import { Arrow, C, fadeIn, Label, num, Stage } from '../../kit';
import { MathText } from '../../math';
import type { Explainer, SceneProps } from '../../types';
import { clamp, svgPoint, useSmoothed, useSpring } from './common';

const PX = 28;
const PX0 = 180;
const PY0 = 118;
const GROUND = 264;
const STRING = 54;
const G = 10;
const M2 = 2;
const MAX_TILT = 0.26;

const ON = { forces: 1, arms: 1, moments: 1, rule: 1 };

function Weight({
  bx,
  by,
  m,
  fill,
  stroke,
  arrowColor,
  forceTex,
  labelLeft = false,
  free,
  onDrag,
}: {
  bx: number;
  by: number;
  m: number;
  fill: string;
  stroke: string;
  arrowColor: string;
  forceTex: string;
  labelLeft?: boolean;
  free: boolean;
  onDrag?: (x: number) => void;
}) {
  const side = 16 + 4 * m;
  const f = m * G;
  const drag = (e: PointerEvent<SVGGElement>) => {
    if (!onDrag || !e.currentTarget.hasPointerCapture(e.pointerId)) return;
    const p = svgPoint(e);
    if (p) onDrag(p.x);
  };
  return (
    <g>
      <line x1={bx} y1={by} x2={bx} y2={by + STRING} stroke={C.ink2} strokeWidth={2} strokeLinecap="round" />
      <Arrow x1={bx} y1={by + 2} x2={bx} y2={by + 2 + f} color={arrowColor} width={3} />
      <MathText x={bx + (labelLeft ? -10 : 10)} y={by + 2 + Math.min(f, 40) / 2 + 5} color={arrowColor} size={14} anchor={labelLeft ? 'end' : 'start'} tex={forceTex} />
      <g
        onPointerDown={(e) => {
          if (!onDrag) return;
          e.currentTarget.setPointerCapture(e.pointerId);
          drag(e);
        }}
        onPointerMove={drag}
        style={onDrag && free ? { cursor: 'grab', touchAction: 'none' } : undefined}
      >
        <rect x={bx - side / 2 - 6} y={by + STRING - 4} width={side + 12} height={side + 12} fill="transparent" />
        <rect x={bx - side / 2} y={by + STRING} width={side} height={side} rx={4} fill={fill} stroke={stroke} strokeWidth={2.5} />
        <Label x={bx} y={by + STRING + side / 2 + 5} anchor="middle" size={12} color={C.ink}>
          {num(m, 0)} кг
        </Label>
      </g>
    </g>
  );
}

function Scene({ params, t, beat, setParam }: SceneProps) {
  const free = beat === null;
  const { forces, arms, moments, rule, ...rest } = params;
  const s = useSmoothed({ m1: rest.m1, l1: rest.l1, l2: rest.l2 }, t, 7);
  const F1 = s.m1 * G;
  const F2 = M2 * G;
  const M1m = F1 * s.l1 * 0.1;
  const M2m = F2 * s.l2 * 0.1;
  const target = MAX_TILT * Math.tanh((M2m - M1m) / 2.5);
  const theta = useSpring(target, t);
  const cos = Math.cos(theta);
  const sin = Math.sin(theta);

  const x1 = -s.l1 * PX;
  const x2 = s.l2 * PX;
  const h1 = { x: PX0 + x1 * cos, y: PY0 + x1 * sin };
  const h2 = { x: PX0 + x2 * cos, y: PY0 + x2 * sin };

  const aForces = free || forces > 0 ? (free ? 1 : fadeIn(t)) : 0;
  const aArms = free || arms > 0 ? (free ? 1 : fadeIn(t)) : 0;
  const aMoments = free || moments > 0 ? (free ? 1 : fadeIn(t)) : 0;
  const aRule = free || rule > 0 ? (free ? 1 : fadeIn(t)) : 0;
  const BR = 64;

  const dragLeft = (x: number) => setParam('l1', clamp(Math.round(((PX0 - x) / PX) * 2) / 2, 0.5, 5));
  const dragRight = (x: number) => setParam('l2', clamp(Math.round(((x - PX0) / PX) * 2) / 2, 0.5, 5));

  return (
    <Stage label="Рычаг с двумя грузами">
      <line x1={10} y1={GROUND} x2={350} y2={GROUND} stroke={C.ink} strokeWidth={3} strokeLinecap="round" />
      <rect x={PX0 - 5} y={PY0 + 34} width={10} height={GROUND - PY0 - 34} fill={C.line} stroke={C.ink} strokeWidth={2} />
      <path
        d={`M${PX0} ${PY0 + 2} L${PX0 - 21} ${PY0 + 36} L${PX0 + 21} ${PY0 + 36} Z`}
        fill={C.lamp}
        stroke={C.ink}
        strokeWidth={2.5}
        strokeLinejoin="round"
      />

      <g transform={`rotate(${(theta * 180) / Math.PI} ${PX0} ${PY0})`}>
        <rect x={PX0 - 152} y={PY0 - 6} width={304} height={12} rx={6} fill={C.table} stroke={C.ink} strokeWidth={2.5} />
        {[-5, -4, -3, -2, -1, 1, 2, 3, 4, 5].map((k) => (
          <line key={k} x1={PX0 + k * PX} y1={PY0 - 6} x2={PX0 + k * PX} y2={PY0 - 1} stroke={C.ink2} strokeWidth={1.5} strokeLinecap="round" />
        ))}
      </g>
      <circle cx={PX0} cy={PY0} r={4.5} fill={C.ink} />

      {aArms > 0 && (
        <g opacity={aArms}>
          <line x1={PX0} y1={BR} x2={PX0} y2={PY0 - 4} stroke={C.muted} strokeWidth={1.5} strokeDasharray="3 4" />
          {[
            { h: h1, tex: 'l_1', color: C.volt },
            { h: h2, tex: 'l_2', color: C.spark },
          ].map(({ h, tex, color }) => (
            <g key={tex}>
              <line x1={h.x} y1={BR} x2={h.x} y2={h.y - 4} stroke={C.muted} strokeWidth={1.5} strokeDasharray="3 4" />
              <line x1={PX0} y1={BR} x2={h.x} y2={BR} stroke={color} strokeWidth={3} strokeLinecap="round" />
              <line x1={h.x} y1={BR - 6} x2={h.x} y2={BR + 6} stroke={color} strokeWidth={3} strokeLinecap="round" />
              <line x1={PX0} y1={BR - 6} x2={PX0} y2={BR + 6} stroke={color} strokeWidth={3} strokeLinecap="round" />
              <MathText x={(PX0 + h.x) / 2} y={BR - 9} anchor="middle" color={color} size={14} tex={tex} />
            </g>
          ))}
        </g>
      )}

      {aForces > 0 && (
        <g opacity={aForces}>
          <Weight
            bx={h1.x}
            by={h1.y}
            m={s.m1}
            fill={C.water}
            stroke={C.volt}
            arrowColor={C.volt}
            forceTex="F_1"
            labelLeft
            free={free}
            onDrag={free ? dragLeft : undefined}
          />
          <Weight bx={h2.x} by={h2.y} m={M2} fill={C.lamp} stroke={C.spark} arrowColor={C.spark} forceTex="F_2" free={free} onDrag={free ? dragRight : undefined} />
        </g>
      )}

      {aMoments > 0 && (
        <g opacity={aMoments}>
          <MathText x={14} y={288} color={C.volt} size={14} tex={`M_1 = ${num(M1m, 1)}\\ Н \\cdot м`} />
          <MathText x={346} y={288} color={C.spark} size={14} anchor="end" tex={`M_2 = ${num(M2m, 1)}\\ Н \\cdot м`} />
        </g>
      )}

      {aRule > 0 && (
        <g opacity={aRule}>
          <MathText halo x={14} y={28} size={15} tex="F_1 l_1 = F_2 l_2" />
        </g>
      )}
      {aMoments > 0 && !aRule && (
        <g opacity={aMoments}>
          <MathText halo x={14} y={28} size={15} tex="M = F l" />
        </g>
      )}
      {!aMoments && aForces > 0 && (
        <g opacity={aForces}>
          <MathText halo x={14} y={28} size={15} tex="F = m g" />
        </g>
      )}
      {free && (
        <Label x={346} y={28} size={14} anchor="end" color={Math.abs(M1m - M2m) < 0.05 ? C.ok : C.muted}>
          {Math.abs(M1m - M2m) < 0.05 ? 'M₁ = M₂ — равновесие' : 'M₁ ≠ M₂'}
        </Label>
      )}
    </Stage>
  );
}

export const lever: Explainer = {
  id: 'ix-lever',
  grade: 'IX',
  theme: 3,
  title: 'Рычаги',
  initial: { m1: 2, l1: 3, l2: 3, ...ON },
  glossary: {
    F_1: { name: 'сила слева (вес левого груза)', unit: 'Н' },
    F_2: { name: 'сила справа (вес правого груза)', unit: 'Н' },
    l_1: { name: 'плечо левой силы — расстояние от опоры до груза', unit: 'м' },
    l_2: { name: 'плечо правой силы', unit: 'м' },
    M_1: { name: 'момент левой силы', unit: 'Н·м' },
    M_2: { name: 'момент правой силы', unit: 'Н·м' },
    M: { name: 'момент силы', unit: 'Н·м' },
  },
  beats: [
    {
      chapter: 'явление',
      caption: 'На рычаге висят два груза. Он может наклоняться, если силы «не уравновешены».',
      params: { m1: 2, l1: 3, l2: 3, forces: 1, arms: 0, moments: 0, rule: 0 },
    },
    {
      chapter: 'явление',
      caption: 'Левый груз тяжелее — рычаг опускается влево. Видны силы, с которыми грузы тянут рычаг вниз.',
      params: { m1: 4, l1: 3, l2: 3, forces: 1, arms: 0, moments: 0, rule: 0 },
    },
    {
      chapter: 'просто',
      caption: 'Плечо силы — это расстояние от опоры до груза по рычагу. Чем длиннее плечо, тем сильнее «крутит».',
      params: { m1: 4, l1: 3, l2: 3, forces: 1, arms: 1, moments: 0, rule: 0 },
    },
    {
      chapter: 'просто',
      caption: 'Момент силы — насколько сила поворачивает рычаг. Считают так: момент равен силе, умноженной на плечо.',
      params: { m1: 4, l1: 3, l2: 3, forces: 1, arms: 1, moments: 1, rule: 0 },
    },
    {
      chapter: 'просто',
      caption: 'Подвинули лёгкий груз дальше от опоры — его момент вырос, и рычаг снова в балансе.',
      params: { m1: 4, l1: 1.5, l2: 3, forces: 1, arms: 1, moments: 1, rule: 0 },
    },
    {
      chapter: 'формула',
      kind: 'formula',
      caption: 'Момент — произведение силы на плечо.',
      formula: 'M = F l',
      hl: ['M', 'F', 'l'],
      params: { m1: 4, l1: 1.5, l2: 3, ...ON },
    },
    {
      chapter: 'формула',
      kind: 'formula',
      caption: 'Рычаг в покое, когда моменты слева и справа равны.',
      formula: 'F_1 l_1 = F_2 l_2',
      hl: ['F_1', 'l_1', 'F_2', 'l_2'],
      params: { m1: 4, l1: 1.5, l2: 3, ...ON },
    },
    {
      chapter: 'пример',
      kind: 'example',
      caption: 'Слева груз 4 кг на расстоянии 1,5 дм от опоры. Справа 2 кг. На каком расстоянии он уравновесит рычаг?',
      given: ['m_1 = 4\\ кг', 'l_1 = 1{,}5\\ дм', 'm_2 = 2\\ кг', 'g = 10\\ м/с^2'],
      steps: [
        'F_1 = m_1 g = 40\\ Н,\\quad F_2 = m_2 g = 20\\ Н',
        'F_1 l_1 = F_2 l_2,\\quad l_2 = \\frac{F_1 l_1}{F_2}',
        'l_2 = \\frac{40 \\cdot 1{,}5}{20} = 3\\ дм',
      ],
      params: { m1: 4, l1: 1.5, l2: 3, ...ON },
    },
    {
      chapter: 'главное',
      kind: 'summary',
      caption: 'Что запомнить про рычаг.',
      points: [
        'Рычаг поворачивается, если моменты с двух сторон не равны.',
        'Момент: $M = F l$ — сила умножается на плечо.',
        'В равновесии $F_1 l_1 = F_2 l_2$ — можно «обменять» силу на расстояние.',
        'Длинное плечо позволяет поднять больший груз меньшей силой.',
      ],
      params: { m1: 3, l1: 4, l2: 2, ...ON },
    },
  ],
  quiz: [
    {
      q: 'Груз вдвое тяжелее, но плечо вдвое короче. Как изменится его момент?',
      options: ['Увеличится вдвое', 'Не изменится', 'Уменьшится вдвое'],
      correct: 1,
      why: 'Момент $M = F l$. Сила в 2 раза больше, плечо в 2 раза меньше — произведение то же.',
    },
    {
      q: 'Рычаг в равновесии. Увеличили только плечо левой силы. Что произойдёт?',
      options: ['Левая часть опустится', 'Правая часть опустится', 'Ничего не изменится'],
      correct: 0,
      why: 'Момент слева $F_1 l_1$ вырос, справа прежний — левый момент больше, рычаг наклонится влево.',
    },
    {
      q: 'Что такое плечо силы?',
      options: ['Длина всего рычага', 'Расстояние от опоры до линии действия силы', 'Вес груза'],
      correct: 1,
      why: 'Плечо — именно расстояние от точки опоры до места, где сила приложена по рычагу.',
    },
  ],
  controls: [
    { key: 'm1', label: 'Масса левого груза m₁', min: 1, max: 5, step: 1, unit: 'кг', digits: 0 },
    { key: 'l1', label: 'Плечо левой силы l₁', min: 0.5, max: 5, step: 0.5, unit: 'дм', digits: 1 },
    { key: 'l2', label: 'Плечо правой силы l₂', min: 0.5, max: 5, step: 0.5, unit: 'дм', digits: 1 },
  ],
  Scene,
};