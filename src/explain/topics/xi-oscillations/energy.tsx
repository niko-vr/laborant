import { Arrow, C, Graph, num, Stage } from '../../kit';
import { MathText } from '../../math';
import type { Explainer, SceneProps } from '../../types';
import { flagOn, springPath, trace } from './helpers';

const WALL_X = 22;
const XC = 190;
const FLOOR = 100;
const SCALE = 18;
const BLOCK_W = 36;
const BLOCK_H = 36;
const A_MAX = 5;
/** Жёсткость этой пружины. Амплитуда на слайдере — в см, энергия на шкале — в мДж: E = 4·A². */
const K = 80;
const BAR_X = 28;
const BAR_W = 304;
const WINDOW = 4;

function Scene({ params, t, beat }: SceneProps) {
  const { A, T, bars, vel, graph, eq, full } = params;
  const free = beat === null;
  const barsA = flagOn(bars, free, t);
  const velA = flagOn(vel, free, t);
  const graphA = flagOn(graph, free, t);
  const eqA = flagOn(eq, free, t);
  const omega = (2 * Math.PI) / T;

  const x = A * SCALE * Math.cos(omega * t);
  const vPx = -A * SCALE * omega * Math.sin(omega * t);
  const bx = XC + x;
  const eRel = (a: number) => (a / A_MAX) ** 2;
  const ep = eRel(A * Math.cos(omega * t));
  const ek = eRel(A * Math.sin(omega * t));
  const total = eRel(A);
  const barW = BAR_W * total;
  const mJ = (rel: number) => rel * 0.5 * K * (A_MAX / 100) ** 2 * 1000;
  const epJ = Math.round(mJ(ep));
  const ekJ = Math.round(mJ(ek));
  const totJ = epJ + ekJ;

  const prefill = free || full > 0;
  const epSeries = trace((s) => eRel(A * Math.cos(omega * s)), t, WINDOW, prefill);
  const ekSeries = trace((s) => eRel(A * Math.sin(omega * s)), t, WINDOW, prefill);
  const flat: [number, number][] = [
    [0, total],
    [WINDOW, total],
  ];

  const reach = Math.max(-58, Math.min(58, vPx * 0.1));
  const arrowY = FLOOR - BLOCK_H - 14;

  const GY = 200;
  const GH = 48;

  return (
    <Stage label="Превращения энергии при колебаниях груза на пружине">
      <rect x={WALL_X - 10} y={46} width={10} height={FLOOR - 46} fill={C.table} stroke={C.ink2} strokeWidth={2} />
      <line x1={WALL_X - 10} x2={344} y1={FLOOR} y2={FLOOR} stroke={C.ink2} strokeWidth={2.5} strokeLinecap="round" />
      <line x1={XC} x2={XC} y1={48} y2={FLOOR + 8} stroke={C.muted} strokeWidth={1.5} strokeDasharray="3 4" />
      <MathText x={XC} y={116} anchor="middle" size={12} color={C.ink2} tex="x = 0" />
      <path
        d={springPath(WALL_X, FLOOR - BLOCK_H / 2, bx - BLOCK_W / 2, FLOOR - BLOCK_H / 2, 8, 8)}
        fill="none"
        stroke={C.ink2}
        strokeWidth={2.5}
        strokeLinejoin="round"
        strokeLinecap="round"
      />
      <rect x={bx - BLOCK_W / 2} y={FLOOR - BLOCK_H} width={BLOCK_W} height={BLOCK_H} rx={5} fill={C.lamp} stroke={C.ink} strokeWidth={2.5} />

      {eqA > 0 && (
        <g opacity={eqA}>
          <MathText halo x={12} y={22} size={14} tex="E = kA^2/2" />
          <MathText x={148} y={22} size={13} color={C.ink2} tex={`k = ${K}\\ \\text{Н/м}`} />
        </g>
      )}

      {velA > 0 && Math.abs(reach) > 14 && (
        <g opacity={velA}>
          <Arrow x1={bx} y1={arrowY} x2={bx + reach} y2={arrowY} color={C.ok} />
          <MathText x={bx + reach + (reach > 0 ? 6 : -6)} y={arrowY - 6} anchor={reach > 0 ? 'start' : 'end'} size={13} color={C.ok} tex="v" />
        </g>
      )}

      {barsA > 0 && (
        <g opacity={barsA}>
          <rect x={BAR_X} y={132} width={Math.max(barW * ep, 0)} height={14} fill={C.volt} stroke={C.ink} strokeWidth={2} />
          <rect x={BAR_X + barW * ep} y={132} width={Math.max(barW * ek, 0)} height={14} fill={C.spark} stroke={C.ink} strokeWidth={2} />
          <rect x={BAR_X} y={132} width={barW} height={14} fill="none" stroke={C.line} strokeWidth={1.5} strokeDasharray="4 4" />
          <circle cx={BAR_X + 6} cy={162} r={5} fill={C.volt} stroke={C.ink} strokeWidth={1.5} />
          <MathText x={BAR_X + 16} y={167} size={13} color={C.volt} tex="E_п" />
          <circle cx={BAR_X + 62} cy={162} r={5} fill={C.spark} stroke={C.ink} strokeWidth={1.5} />
          <MathText x={BAR_X + 72} y={167} size={13} color={C.spark} tex="E_к" />
          <MathText x={200} y={167} size={13} color={C.ink} tex={`E = ${num(totJ, 0)}\\ \\text{мДж}`} />
        </g>
      )}

      {graphA > 0 && (
        <g opacity={graphA}>
          <Graph
            x={40}
            y={GY}
            w={280}
            h={GH}
            xMax={WINDOW}
            yMin={0}
            yMax={1.05}
            xLabel=""
            yLabel=""
            series={[
              { points: flat, color: C.muted, dashed: true },
              { points: epSeries, color: C.volt },
              { points: ekSeries, color: C.spark },
            ]}
          />
          <MathText x={44} y={GY - 2} size={12} color={C.ink2} tex="E" />
          <MathText x={324} y={GY + GH + 4} anchor="end" size={12} color={C.ink2} tex="t" />
        </g>
      )}

      {free && barsA > 0 && (
        <>
          <MathText x={12} y={286} size={13} color={C.volt} tex={`E_п = ${num(epJ, 0)}\\ \\text{мДж}`} />
          <MathText x={124} y={286} size={13} color={C.spark} tex={`E_к = ${num(ekJ, 0)}\\ \\text{мДж}`} />
          <MathText x={236} y={286} size={13} color={C.ink} tex={`E = ${num(totJ, 0)}\\ \\text{мДж}`} />
        </>
      )}
    </Stage>
  );
}

const ON = { bars: 1, vel: 1, graph: 1, eq: 1, full: 1 };

export const energy: Explainer = {
  id: 'xi-energy',
  grade: 'XI',
  theme: 1,
  title: 'Превращения энергии при гармонических колебаниях',
  initial: { A: 4, T: 2, ...ON },
  glossary: {
    x: { name: 'смещение от положения равновесия', unit: 'м' },
    A: { name: 'амплитуда', unit: 'м' },
    E: { name: 'полная энергия колебаний', unit: 'Дж' },
    k: { name: 'жёсткость пружины', unit: 'Н/м' },
    m: { name: 'масса груза', unit: 'кг' },
    v_m: { name: 'максимальная скорость груза', unit: 'м/с' },
    ω: { name: 'угловая частота собственных колебаний', unit: 'рад/с' },
  },
  beats: [
    {
      chapter: 'явление',
      caption: 'Груз на пружине качается около середины. В краях на миг замирает, в середине пролетает быстро.',
      params: { A: 4, T: 2, bars: 0, vel: 0, graph: 0, eq: 0, full: 0 },
    },
    {
      chapter: 'явление',
      caption: 'Смотри на скорость: стрелка длинная в середине и пропадает в крайних точках.',
      params: { A: 4, T: 2, bars: 0, vel: 1, graph: 0, eq: 0, full: 0 },
    },
    {
      chapter: 'просто',
      caption: 'В краях пружина растянута — это энергия положения. В середине вся она перешла в энергию движения. Как качели: вверху запас высоты, внизу скорость.',
      params: { A: 4, T: 2, bars: 1, vel: 1, graph: 0, eq: 0, full: 0 },
    },
    {
      chapter: 'просто',
      caption: 'Одна энергия перетекает в другую, а сумма — ровная черта. Ускорим качание: полная полоска той же длины, размах ведь прежний.',
      params: { A: 4, T: 1.2, bars: 1, vel: 1, graph: 1, eq: 0, full: 0 },
    },
    {
      chapter: 'просто',
      caption: 'Маленький размах — пружина едва растянута, и полоска энергии короткая.',
      params: { A: 2, T: 2, bars: 1, vel: 1, graph: 1, eq: 0, full: 1 },
    },
    {
      chapter: 'формула',
      kind: 'formula',
      caption: 'Потенциальную энергию считают от равновесия, где пружина уже держит вес груза. Кинетическая — от скорости.',
      formula: 'E = E_п + E_к = \\frac{kx^2}{2} + \\frac{mv^2}{2}',
      hl: ['E_п', 'E_к', 'k', 'x', 'v'],
      params: { A: 4, T: 2, bars: 1, vel: 1, graph: 1, eq: 1, full: 1 },
    },
    {
      chapter: 'формула',
      kind: 'formula',
      caption: 'Полная энергия зависит от квадрата амплитуды. Размах вдвое больше — энергия в четыре раза больше. От периода она не зависит.',
      formula: 'E = \\frac{kA^2}{2}',
      hl: ['E', 'k', 'A'],
      params: { A: 4, T: 2, bars: 1, vel: 1, graph: 1, eq: 1, full: 1 },
    },
    {
      chapter: 'формула',
      kind: 'formula',
      caption: 'Быстрее всего груз движется в середине. Эту скорость задаёт жёсткость, масса и амплитуда.',
      formula: 'v_m = A\\omega,\\ \\omega = \\sqrt{\\frac{k}{m}}',
      hl: ['v_m', 'A', 'ω', 'k', 'm'],
      params: { A: 4, T: 2, bars: 1, vel: 1, graph: 1, eq: 1, full: 1 },
    },
    {
      chapter: 'пример',
      kind: 'example',
      caption: 'Пружина жёсткостью 80 Н/м, груз 0,2 кг, амплитуда 5 см. Найдём энергию и наибольшую скорость.',
      given: ['k = 80\\ \\text{Н/м}', 'm = 0{,}2\\ \\text{кг}', 'A = 5\\ \\text{см} = 0{,}05\\ \\text{м}'],
      steps: [
        'E = \\frac{kA^2}{2}',
        'A^2 = (0{,}05)^2 = 0{,}0025',
        'E = \\frac{80 \\cdot 0{,}0025}{2} = 0{,}1\\ \\text{Дж} = 100\\ \\text{мДж}',
        '\\omega = \\sqrt{\\frac{k}{m}} = \\sqrt{\\frac{80}{0{,}2}} = \\sqrt{400} = 20\\ \\text{рад/с}',
        'v_m = \\omega A = 20 \\cdot 0{,}05 = 1\\ \\text{м/с}',
      ],
      params: { A: 5, T: 2, bars: 1, vel: 1, graph: 1, eq: 1, full: 1 },
    },
    {
      chapter: 'главное',
      kind: 'summary',
      caption: 'Запомни, как энергия переходит из одного вида в другой.',
      points: [
        'В крайних точках скорость равна нулю: вся энергия потенциальная, $E_п = kx^2/2$.',
        'В равновесии смещение ноль: вся энергия кинетическая, $E_к = mv^2/2$.',
        'Сумма не меняется: $E = kA^2/2$. Период на полную энергию не влияет.',
        'Амплитуда вдвое больше — энергия вчетверо больше.',
      ],
      params: { A: 4, T: 2, ...ON },
    },
  ],
  quiz: [
    {
      q: 'Амплитуду увеличили в 2 раза. Что стало с полной энергией?',
      options: ['Выросла в 2 раза', 'Выросла в 4 раза', 'Не изменилась'],
      correct: 1,
      why: 'Полная энергия $E = kA^2/2$. Амплитуда стоит в квадрате, поэтому вдвое больший размах даёт вчетверо большую энергию.',
    },
    {
      q: 'Где кинетическая энергия груза больше всего?',
      options: ['В крайнем положении', 'В положении равновесия', 'Одинакова всюду'],
      correct: 1,
      why: 'Через середину груз пролетает быстрее всего. Там смещение от равновесия равно нулю, и вся энергия — кинетическая.',
    },
    {
      q: 'В крайнем положении груз на миг останавливается. Чему равна кинетическая энергия?',
      options: ['Максимальна', 'Равна нулю', 'Равна полной энергии'],
      correct: 1,
      why: '$E_к = mv^2/2$. Скорость в этот миг равна нулю, значит и кинетическая энергия равна нулю. Весь запас — в пружине.',
    },
  ],
  controls: [
    { key: 'A', label: 'Амплитуда $A$', min: 1, max: 5, step: 0.5, unit: 'см', digits: 1 },
    { key: 'T', label: 'Период $T$', min: 1, max: 3, step: 0.1, unit: 'с', digits: 1 },
  ],
  Scene,
};
