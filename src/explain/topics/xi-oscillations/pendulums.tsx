import { C, num, Stage } from '../../kit';
import { MathText } from '../../math';
import type { Explainer, SceneProps } from '../../types';
import { flagOn, springPath } from './helpers';

const G = 9.8;
const TOP = 36;
const SPRING_X = 84;
const PIVOT_X = 246;
const PX_PER_M_THREAD = 110;
const PX_PER_M_SPRING = 45;
const SPRING_L0 = 44;
const SPRING_AMP = 16;
const THREAD_ANGLE = 0.28;

function Ceiling({ cx }: { cx: number }) {
  const hatch = [-30, -18, -6, 6, 18, 30];
  return (
    <g stroke={C.ink2} strokeLinecap="round">
      <line x1={cx - 38} x2={cx + 38} y1={TOP} y2={TOP} strokeWidth={3} />
      {hatch.map((d) => (
        <line key={d} x1={cx + d} x2={cx + d - 7} y1={TOP} y2={TOP - 8} strokeWidth={2} />
      ))}
    </g>
  );
}

function Scene({ params, t, beat }: SceneProps) {
  const { l, m, k, len, times, eq } = params;
  const free = beat === null;
  const lenA = flagOn(len, free, t);
  const timesA = flagOn(times, free, t);
  const eqA = flagOn(eq, free, t);

  const Tm = 2 * Math.PI * Math.sqrt(l / G);
  const Ts = 2 * Math.PI * Math.sqrt(m / k);

  const L = l * PX_PER_M_THREAD;
  const theta = THREAD_ANGLE * Math.cos((2 * Math.PI * t) / Tm);
  const bx = PIVOT_X + L * Math.sin(theta);
  const by = TOP + L * Math.cos(theta);

  const ext = ((m * G) / k) * PX_PER_M_SPRING;
  const restLen = SPRING_L0 + ext;
  const side = 22 + m * 30;
  const high = side * 0.8;
  const topY = TOP + restLen + SPRING_AMP * Math.cos((2 * Math.PI * t) / Ts);

  return (
    <Stage label="Пружинный и математический маятники">
      <line x1={165} x2={165} y1={20} y2={248} stroke={C.line} strokeWidth={2} strokeDasharray="2 6" strokeLinecap="round" />

      <Ceiling cx={SPRING_X} />
      <line x1={SPRING_X - 30} x2={SPRING_X + 30} y1={TOP + restLen + high / 2} y2={TOP + restLen + high / 2} stroke={C.line} strokeWidth={2} strokeDasharray="4 5" />
      <path d={springPath(SPRING_X, TOP, SPRING_X, topY, 8, 10)} fill="none" stroke={C.ink2} strokeWidth={2.5} strokeLinejoin="round" strokeLinecap="round" />
      <rect x={SPRING_X - side / 2} y={topY} width={side} height={high} rx={5} fill={C.lamp} stroke={C.ink} strokeWidth={2.5} />
      <MathText x={SPRING_X} y={topY + high / 2 + 4} anchor="middle" size={13} tex="m" />
      <MathText x={SPRING_X + 28} y={TOP + 22} size={14} color={C.ink2} tex="k" />

      <Ceiling cx={PIVOT_X} />
      <line x1={PIVOT_X} x2={PIVOT_X} y1={TOP} y2={TOP + L + 12} stroke={C.line} strokeWidth={2} strokeDasharray="4 5" />
      <line x1={PIVOT_X} y1={TOP} x2={bx} y2={by} stroke={C.ink2} strokeWidth={2} strokeLinecap="round" />
      <circle cx={bx} cy={by} r={11} fill={C.spark} stroke={C.ink} strokeWidth={2.5} />
      <MathText x={bx} y={by + 4} anchor="middle" size={13} color={C.paper} tex="m" />

      {lenA > 0 && (
        <g opacity={lenA} stroke={C.violet} strokeWidth={2.5} strokeLinecap="round">
          <line x1={PIVOT_X + 62} x2={PIVOT_X + 62} y1={TOP} y2={TOP + L} />
          <line x1={PIVOT_X + 56} x2={PIVOT_X + 68} y1={TOP} y2={TOP} />
          <line x1={PIVOT_X + 56} x2={PIVOT_X + 68} y1={TOP + L} y2={TOP + L} />
          <g stroke="none">
            <MathText x={PIVOT_X + 72} y={TOP + Math.min(L, 150) / 2 + 5} size={15} color={C.violet} tex="l" />
          </g>
        </g>
      )}

      {timesA > 0 && (
        <g opacity={timesA}>
          <MathText x={SPRING_X} y={258} anchor="middle" size={14} color={C.ink} tex={`T = ${num(Ts, 2)}\\ \\text{с}`} />
          <MathText x={PIVOT_X} y={258} anchor="middle" size={14} color={C.spark} tex={`T = ${num(Tm, 2)}\\ \\text{с}`} />
        </g>
      )}

      {eqA > 0 && (
        <g opacity={eqA}>
          <MathText x={SPRING_X} y={284} anchor="middle" size={13} color={C.ink} tex={"T = 2\\pi\\sqrt{m/k}"} />
          <MathText x={PIVOT_X} y={284} anchor="middle" size={13} color={C.spark} tex={"T = 2\\pi\\sqrt{l/g}"} />
        </g>
      )}
    </Stage>
  );
}

const ON = { len: 1, times: 1, eq: 1 };

export const pendulums: Explainer = {
  id: 'xi-pendulums',
  grade: 'XI',
  theme: 1,
  title: 'Пружинный и математический маятники',
  initial: { l: 1, m: 0.2, k: 4, ...ON },
  glossary: {
    l: { name: 'длина нити', unit: 'м' },
    m: { name: 'масса груза', unit: 'кг' },
    k: { name: 'жёсткость пружины', unit: 'Н/м' },
    T_1: { name: 'период пружинного маятника', unit: 'с' },
    T_2: { name: 'период математического маятника', unit: 'с' },
  },
  beats: [
    {
      chapter: 'явление',
      caption: 'Рядом два маятника: груз на пружине и шарик на нити. Оба качаются сами.',
      params: { l: 1, m: 0.2, k: 4, len: 0, times: 0, eq: 0 },
    },
    {
      chapter: 'явление',
      caption: 'Укоротим нить — шарик заметался чаще. У пружины свой ритм, он от нити не зависит.',
      params: { l: 0.45, m: 0.2, k: 4, len: 0, times: 0, eq: 0 },
    },
    {
      chapter: 'просто',
      caption: 'Длинные качели идут медленно: шарику дальше доходить до края. Период растёт вместе с длиной нити.',
      params: { l: 1.5, m: 0.2, k: 4, len: 1, times: 1, eq: 0 },
    },
    {
      chapter: 'просто',
      caption: 'Тяжёлый груз на мягкой пружине качается лениво. Его труднее разогнать, как тяжёлые качели.',
      params: { l: 1, m: 0.5, k: 2, len: 1, times: 1, eq: 0 },
    },
    {
      chapter: 'просто',
      caption: 'Жёсткая пружина сильнее тянет груз назад — колебания чаще. Масса шарика на нити период не меняет.',
      params: { l: 1, m: 0.2, k: 10, len: 1, times: 1, eq: 0 },
    },
    {
      chapter: 'формула',
      kind: 'formula',
      caption: 'У шарика на нити период зависит от длины и от g. Массы в формуле нет. Угол должен быть небольшим, как на рисунке.',
      formula: 'T = 2\\pi\\sqrt{\\frac{l}{g}}',
      hl: ['T', 'l', 'g'],
      params: { l: 1, m: 0.2, k: 4, len: 1, times: 1, eq: 1 },
    },
    {
      chapter: 'формула',
      kind: 'formula',
      caption: 'У груза на пружине период зависит от массы и жёсткости. Тяжелее груз или мягче пружина — период больше.',
      formula: 'T = 2\\pi\\sqrt{\\frac{m}{k}}',
      hl: ['T', 'm', 'k'],
      params: { l: 1, m: 0.2, k: 4, len: 1, times: 1, eq: 1 },
    },
    {
      chapter: 'пример',
      kind: 'example',
      caption: 'Найдём периоды пружинного и математического маятников.',
      given: ['m = 0{,}1\\ \\text{кг},\\ k = 10\\ \\text{Н/м}', 'l = 1\\ \\text{м},\\ g = 9{,}8\\ \\text{м/с}^2'],
      steps: [
        'T_1 = 2\\pi\\sqrt{\\frac{m}{k}} = 2\\pi\\sqrt{\\frac{0{,}1}{10}}',
        '\\sqrt{0{,}01} = 0{,}1,\\ T_1 = 2\\pi \\cdot 0{,}1 \\approx 0{,}63\\ \\text{с}',
        'T_2 = 2\\pi\\sqrt{\\frac{l}{g}} = 2\\pi\\sqrt{\\frac{1}{9{,}8}} \\approx 2{,}01\\ \\text{с}',
      ],
      params: { l: 1, m: 0.1, k: 10, len: 1, times: 1, eq: 1 },
    },
    {
      chapter: 'главное',
      kind: 'summary',
      caption: 'Запомни, от чего зависит период каждого маятника.',
      points: [
        'Математический маятник — шарик на нити. $T = 2\\pi\\sqrt{l/g}$, масса не входит.',
        'Чем длиннее нить, тем больше период. В 4 раза длиннее — период в 2 раза больше.',
        'Пружинный маятник: $T = 2\\pi\\sqrt{m/k}$. Тяжелее груз — медленнее, жёстче пружина — быстрее.',
        'Формула нити верна при небольшом угле отклонения.',
      ],
      params: { l: 1, m: 0.2, k: 4, ...ON },
    },
  ],
  quiz: [
    {
      q: 'Нить сделали в 4 раза длиннее. Как изменится период?',
      options: ['Вырастет в 4 раза', 'Вырастет в 2 раза', 'Не изменится'],
      correct: 1,
      why: 'Период $T = 2\\pi\\sqrt{l/g}$. Длина под корнем: в 4 раза больше $l$ даёт период в 2 раза больше.',
    },
    {
      q: 'У шарика на нити увеличили массу, длину не меняли. Что с периодом?',
      options: ['Станет больше', 'Не изменится', 'Станет меньше'],
      correct: 1,
      why: 'В формуле $T = 2\\pi\\sqrt{l/g}$ массы нет. Тяжёлый и лёгкий шарик на одной нити качаются одинаково.',
    },
    {
      q: 'Жёсткость пружины увеличили в 4 раза, масса груза та же. Период пружинного маятника…',
      options: ['Уменьшится в 2 раза', 'Увеличится в 2 раза', 'Не изменится'],
      correct: 0,
      why: '$T = 2\\pi\\sqrt{m/k}$. Жёсткость в знаменателе: в 4 раза больше $k$ — период в 2 раза меньше.',
    },
  ],
  controls: [
    { key: 'l', label: 'Длина нити $l$', min: 0.2, max: 1.6, step: 0.1, unit: 'м', digits: 1 },
    { key: 'm', label: 'Масса груза $m$', min: 0.1, max: 0.5, step: 0.1, unit: 'кг', digits: 1 },
    { key: 'k', label: 'Жёсткость пружины $k$', min: 2, max: 10, step: 1, unit: 'Н/м', digits: 0 },
  ],
  Scene,
};
