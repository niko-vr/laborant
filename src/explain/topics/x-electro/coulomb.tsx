import { Arrow, C, fadeIn, num, Readout, Stage } from '../../kit';
import { MathText } from '../../math';
import type { Explainer, SceneProps } from '../../types';
import { Charge, clamp, dragHandlers, K_COULOMB, Txt } from './common';

const CX = 180;
const CY = 150;
const PX_PER_CM = 11;
const ROW1 = 96;
const ROW2 = 208;
const MAX_LEN = 100;

const radius = (q: number) => 12 + 2 * Math.abs(q);
const forceMicroN = (q1: number, q2: number, rCm: number) => (K_COULOMB * Math.abs(q1 * q2) * 1e-18) / (rCm * 0.01) ** 2 * 1e6;

function Scene({ params, t, beat, setParam }: SceneProps) {
  const { q1, q2, r, forces, equal, eq } = params;
  const free = beat === null;
  const x1 = CX - PX_PER_CM * r;
  const x2 = CX + PX_PER_CM * r;
  const R1 = radius(q1);
  const R2 = radius(q2);

  const F = forceMicroN(q1, q2, r);
  const len = F > 0 && (free || forces > 0) ? clamp(0.75 * F, 14, MAX_LEN) : 0;
  const repel = q1 * q2 > 0;
  const dir1 = repel ? -1 : 1;
  const showEqual = (free || equal > 0) && len > 0;
  const showEq = free || eq > 0;
  const eqA = free ? 1 : fadeIn(t, 0, 0.5);

  const drag = dragHandlers(free, (x) => setParam('r', clamp(Math.round(((x - CX) / PX_PER_CM) * 2) / 2, 5, 10)));

  return (
    <Stage label="Два точечных заряда и силы их взаимодействия">
      {showEq && (
        <g opacity={eqA}>
          <MathText halo x={14} y={26} size={15} tex={"F = k\\dfrac{|q_1||q_2|}{r^2}"} />
        </g>
      )}

      <line x1={x1 + R1 + 3} y1={CY} x2={x2 - R2 - 3} y2={CY} stroke={C.muted} strokeWidth={2} strokeDasharray="2 5" strokeLinecap="round" />
      <MathText x={CX} y={CY - 8} anchor="middle" size={13} color={C.ink2} tex="r" />

      {len > 0 && (
        <>
          <line x1={x1} y1={ROW1 + 4} x2={x1} y2={CY - R1 - 2} stroke={C.line} strokeWidth={2} strokeDasharray="3 4" />
          <line x1={x2} y1={ROW2 - 4} x2={x2} y2={CY + R2 + 2} stroke={C.line} strokeWidth={2} strokeDasharray="3 4" />
          <Arrow x1={x1} y1={ROW1} x2={x1 + dir1 * len} y2={ROW1} color={C.spark} />
          <Arrow x1={x2} y1={ROW2} x2={x2 - dir1 * len} y2={ROW2} color={C.volt} />
          <MathText x={x1 + (dir1 * len) / 2} y={ROW1 - 9} anchor="middle" color={C.spark} tex="F_{12}" />
          <MathText x={x2 - (dir1 * len) / 2} y={ROW2 + 22} anchor="middle" color={C.volt} tex="F_{21}" />
        </>
      )}

      <g {...drag}>
        {q1 === 0 ? <circle cx={x1} cy={CY} r={R1} fill={C.table} stroke={C.ink} strokeWidth={2.5} /> : <Charge x={x1} y={CY} sign={q1 > 0 ? 1 : -1} r={R1} />}
        {q2 === 0 ? <circle cx={x2} cy={CY} r={R2} fill={C.table} stroke={C.ink} strokeWidth={2.5} /> : <Charge x={x2} y={CY} sign={q2 > 0 ? 1 : -1} r={R2} />}
      </g>

      <MathText x={x1} y={CY + R1 + 17} anchor="middle" size={12} color={C.ink2} tex={`q_1 = ${q1 >= 0 ? '+' : ''}${q1}\\ \\text{нКл}`} />
      <MathText x={x2} y={CY + R2 + 17} anchor="middle" size={12} color={C.ink2} tex={`q_2 = ${q2 >= 0 ? '+' : ''}${q2}\\ \\text{нКл}`} />

      {showEqual && (
        <g opacity={free ? 1 : fadeIn(t, 0, 0.45)}>
          <MathText x={CX} y={62} anchor="middle" size={16} color={C.ok} tex={"|F_{12}| = |F_{21}|"} />
        </g>
      )}

      {free && (
        <>
          <Readout x={14} y={270}>
            F = {num(F, 1)} мкН
          </Readout>
          <Readout x={14} y={290} color={C.ink2}>
            r = {num(r, 1)} см · {repel ? 'отталкивание' : q1 * q2 < 0 ? 'притяжение' : 'сил нет'}
          </Readout>
          <Txt x={346} y={290} anchor="end" size={11} color={C.muted} weight={700}>
            тяни заряд q₂
          </Txt>
        </>
      )}
    </Stage>
  );
}

const ON = { forces: 1, equal: 1, eq: 1 };

export const coulomb: Explainer = {
  id: 'x-coulomb',
  grade: 'X',
  theme: 3,
  title: 'Закон Кулона',
  initial: { q1: 3, q2: 3, r: 5, ...ON },
  glossary: {
    k: { name: 'постоянная электростатического взаимодействия', unit: 'Н·м²/Кл²' },
    q_1: { name: 'заряд первого тела', unit: 'Кл' },
    q_2: { name: 'заряд второго тела', unit: 'Кл' },
    F_12: { name: 'сила, действующая на заряд q₁ со стороны q₂', unit: 'Н' },
    F_21: { name: 'сила, действующая на заряд q₂ со стороны q₁', unit: 'Н' },
  },
  beats: [
    {
      chapter: 'явление',
      caption: 'Два положительных заряда рядом — их отталкивает. Взаимодействие на расстоянии назовём действием электрических сил.',
      params: { q1: 3, q2: 3, r: 5, forces: 1, equal: 0, eq: 0 },
    },
    {
      chapter: 'явление',
      caption: 'Положительный и отрицательный заряд притягиваются — как разноимённые полюса магнита.',
      params: { q1: 3, q2: -3, r: 5, forces: 1, equal: 0, eq: 0 },
    },
    {
      chapter: 'просто',
      caption: 'Сила на первый заряд и сила на второй равны по модулю, но направлены в противоположные стороны — третий закон Ньютона.',
      params: { q1: 3, q2: 3, r: 5, forces: 1, equal: 1, eq: 0 },
    },
    {
      chapter: 'просто',
      caption: 'Увеличили один заряд вдвое — сила выросла вдвое. Сила пропорциональна произведению зарядов.',
      params: { q1: 6, q2: 3, r: 5, forces: 1, equal: 1, eq: 0 },
    },
    {
      chapter: 'просто',
      caption: 'Расстояние увеличили вдвое — сила стала в четыре раза меньше. Она быстро ослабевает с расстоянием.',
      params: { q1: 6, q2: 6, r: 10, forces: 1, equal: 1, eq: 0 },
    },
    {
      chapter: 'формула',
      kind: 'formula',
      caption: 'Модуль силы между точечными зарядами в вакууме записывают так.',
      formula: 'F = k\\dfrac{|q_1||q_2|}{r^2}',
      hl: ['F', 'k', 'q_1', 'q_2', 'r'],
      params: { q1: 6, q2: -6, r: 5, ...ON },
    },
    {
      chapter: 'формула',
      kind: 'formula',
      caption: 'Коэффициент $k$ — постоянная: в СИ $k \\approx 9 \\cdot 10^9$ Н·м²/Кл². Знак силы берут из знаков зарядов.',
      say: 'Коэффициент кэ — постоянная: в СИ кэ примерно девять на десять в девятой ньютон метр квадратный на кулон в квадрате. Знак силы берут из знаков зарядов.',
      formula: 'k \\approx 9 \\cdot 10^9\\ \\text{Н·м}^2/\\text{Кл}^2',
      hl: ['k'],
      params: { q1: 3, q2: -3, r: 5, ...ON },
    },
    {
      chapter: 'пример',
      kind: 'example',
      caption: 'Найдём силу взаимодействия двух точечных зарядов в вакууме.',
      given: ['q_1 = 2 \\cdot 10^{-8}\\ \\text{Кл}', 'q_2 = -3 \\cdot 10^{-8}\\ \\text{Кл}', 'r = 0{,}3\\ \\text{м}', 'k = 9 \\cdot 10^9\\ \\text{Н·м}^2/\\text{Кл}^2'],
      steps: [
        'F = k\\dfrac{|q_1||q_2|}{r^2}',
        '|q_1||q_2| = 2 \\cdot 10^{-8} \\cdot 3 \\cdot 10^{-8} = 6 \\cdot 10^{-16}\\ \\text{Кл}^2',
        'r^2 = 0{,}09\\ \\text{м}^2',
        'F = 9 \\cdot 10^9 \\cdot \\dfrac{6 \\cdot 10^{-16}}{0{,}09} = 6 \\cdot 10^{-6}\\ \\text{Н}',
      ],
      params: { q1: 2, q2: -3, r: 8, ...ON },
    },
    {
      chapter: 'главное',
      kind: 'summary',
      caption: 'Закон Кулона — главное.',
      points: [
        'Одноимённые заряды отталкиваются, разноимённые притягиваются.',
        '$F = k|q_1 q_2|/r^2$ — сила тем больше, чем больше заряды и чем ближе они друг к другу.',
        'Силы на оба заряда равны по модулю: $|F_{12}| = |F_{21}|$.',
        'Постоянная $k \\approx 9 \\cdot 10^9$ Н·м²/Кл² в вакууме.',
      ],
      params: { q1: 3, q2: -3, r: 5, ...ON },
    },
  ],
  quiz: [
    {
      q: 'Два положительных заряда сблизили. Что с силой отталкивания?',
      options: ['Уменьшится', 'Увеличится', 'Не изменится'],
      correct: 1,
      why: 'При меньшем $r$ знаменатель $r^2$ меньше — модуль силы $F$ растёт.',
    },
    {
      q: 'Заряд q₁ увеличили в 3 раза, q₂ и r не меняли. Сила изменится во сколько раз?',
      options: ['В 3 раза', 'В 9 раз', 'В 1,5 раза'],
      correct: 0,
      why: 'Сила пропорциональна $|q_1 q_2|$: при фиксированном $q_2$ она растёт вместе с $|q_1|$.',
    },
    {
      q: 'Модуль силы |F₁₂| равен 4 мкН. Чему равен |F₂₁|?',
      options: ['2 мкН', '4 мкН', '8 мкН'],
      correct: 1,
      why: 'Силы взаимодействия двух зарядов всегда равны по модулю и противоположны по направлению.',
    },
  ],
  controls: [
    { key: 'q1', label: 'Заряд $q_1$', min: -6, max: 6, step: 1, unit: 'нКл', digits: 0 },
    { key: 'q2', label: 'Заряд $q_2$', min: -6, max: 6, step: 1, unit: 'нКл', digits: 0 },
    { key: 'r', label: 'Расстояние $r$', min: 5, max: 10, step: 0.5, unit: 'см', digits: 1 },
  ],
  Scene,
};