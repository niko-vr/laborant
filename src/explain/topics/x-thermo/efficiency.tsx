import { C, fadeIn, num, Stage } from '../../kit';
import { MathText } from '../../math';
import type { Explainer, SceneProps } from '../../types';
import { clamp, useSmooth } from './common';

const H_MAX = 128;
const COL_X = 28;
const COL_W = 44;
const TOP = 64;
const BAR_X = 156;
const BAR_W = 34;
const GAP = 20;

function Scene({ params, t, beat }: SceneProps) {
  const free = beat === null;
  const on = (flag: number) => free || flag > 0;
  const pop = (flag: number) => (free ? 1 : flag > 0 ? fadeIn(t, 0.05, 0.45) : 0);

  const q1 = useSmooth(params.Q1, t, 0.16);
  const ratio = useSmooth(params.q, t, 0.16) / 100;
  const q2 = q1 * ratio;
  const a = q1 - q2;
  const eta = a / q1;
  const h1 = H_MAX * Math.sqrt(q1 / 1000);
  const hA = h1 * (a / q1);
  const h2 = h1 * (q2 / q1);
  const aTop = TOP;
  const bTop = aTop + hA + GAP;
  const yA = clamp(aTop + hA / 2, 78, 150);
  const y2 = clamp(bTop + h2 / 2, yA + 22, 236);
  const form = params.form > 1.5 ? '\\eta = \\frac{Q_1 - Q_2}{Q_1}' : '\\eta = \\frac{A}{Q_1}';

  return (
    <Stage label="Баланс энергии теплового двигателя и КПД">
      <MathText x={COL_X} y={28} size={15} color={C.spark} tex={`Q_1 = ${num(q1, 0)}\\ Дж`} />
      {(free || params.eq > 0) && (
        <g opacity={free ? 1 : pop(params.eq)}>
          <MathText x={346} y={28} size={15} anchor="end" color={C.violet} tex={form} />
        </g>
      )}

      <rect x={COL_X} y={TOP} width={COL_W} height={h1} rx={4} fill={C.spark} stroke={C.ink} strokeWidth={2.5} />
      <MathText x={COL_X + COL_W / 2} y={TOP - 8} anchor="middle" size={14} color={C.spark} tex="Q_1" />

      {on(params.waste) && (
        <g opacity={pop(params.waste)}>
          <polygon points={`${COL_X + COL_W},${TOP + hA} ${BAR_X},${bTop} ${BAR_X},${bTop + h2} ${COL_X + COL_W},${TOP + h1}`} fill={C.volt} opacity={0.35} />
          <rect x={BAR_X} y={bTop} width={BAR_W} height={Math.max(h2, 1)} rx={4} fill={C.volt} stroke={C.ink} strokeWidth={2.5} />
          <MathText x={BAR_X + BAR_W + 8} y={y2} size={14} color={C.volt} tex={`Q_2 = ${num(q2, 0)}`} />
        </g>
      )}
      {on(params.work) && (
        <g opacity={pop(params.work)}>
          <polygon points={`${COL_X + COL_W},${TOP} ${BAR_X},${aTop} ${BAR_X},${aTop + hA} ${COL_X + COL_W},${TOP + hA}`} fill={C.ok} opacity={0.35} />
          <rect x={BAR_X} y={aTop} width={BAR_W} height={Math.max(hA, 1)} rx={4} fill={C.ok} stroke={C.ink} strokeWidth={2.5} />
          <MathText x={BAR_X + BAR_W + 8} y={yA} size={14} color={C.ok} tex={`A = ${num(a, 0)}`} />
        </g>
      )}

      {on(params.eta) && (
        <g opacity={pop(params.eta)}>
          <rect x={78} y={258} width={168} height={30} rx={15} fill={C.paper} stroke={C.violet} strokeWidth={2.5} />
          <MathText x={162} y={278} anchor="middle" size={16} color={C.violet} tex={`\\eta = ${num(eta * 100, 0)}\\%`} />
        </g>
      )}
    </Stage>
  );
}

const OFF = { waste: 0, work: 0, eta: 0, eq: 0, form: 1 };
const ON = { waste: 1, work: 1, eta: 1, eq: 1, form: 1 };

export const efficiency: Explainer = {
  id: 'x-efficiency',
  grade: 'X',
  theme: 2,
  title: 'Коэффициент полезного действия тепловых двигателей',
  initial: { Q1: 500, q: 60, ...ON },
  glossary: {
    η: { name: 'КПД — доля теплоты нагревателя, ставшая полезной работой' },
    η_max: { name: 'максимальный КПД идеального двигателя Карно' },
    A: { name: 'полезная работа двигателя за цикл', unit: 'Дж' },
    Q_1: { name: 'теплота, полученная от нагревателя', unit: 'Дж' },
    Q_2: { name: 'теплота, отданная холодильнику', unit: 'Дж' },
    T_1: { name: 'температура нагревателя', unit: 'К' },
    T_2: { name: 'температура холодильника', unit: 'К' },
  },
  beats: [
    {
      chapter: 'явление',
      caption: 'Нагреватель отдаёт двигателю за цикл порцию теплоты. Это вся энергия, которая досталась машине.',
      params: { Q1: 600, q: 70, ...OFF },
    },
    {
      chapter: 'явление',
      caption: 'Столбик делится. Часть теплоты уходит в холод, и только остаток можно превратить в работу.',
      params: { Q1: 600, q: 70, ...OFF, waste: 1, work: 1 },
    },
    {
      chapter: 'просто',
      caption: 'Нижняя доля — холодильник. Туда теплота улетает, как жар в трубу печки. Колёса ею не крутят.',
      params: { Q1: 600, q: 70, ...OFF, waste: 1, work: 1 },
    },
    {
      chapter: 'просто',
      caption: 'Верхний кусок — полезная работа. КПД показывает, какая доля исходной теплоты стала этой работой.',
      params: { Q1: 600, q: 70, ...OFF, waste: 1, work: 1, eta: 1 },
    },
    {
      chapter: 'просто',
      caption: 'Отдай холодильнику меньше — работе останется больше, и КПД выше. Но ноль отдать нельзя.',
      params: { Q1: 600, q: 35, ...OFF, waste: 1, work: 1, eta: 1 },
    },
    {
      chapter: 'формула',
      kind: 'formula',
      caption: 'КПД — полезная работа, делённая на теплоту от нагревателя. Часто его пишут в процентах.',
      formula: '\\eta = \\frac{A}{Q_1}',
      hl: ['η', 'A', 'Q_1'],
      params: { Q1: 500, q: 60, ...ON, form: 1 },
    },
    {
      chapter: 'формула',
      kind: 'formula',
      caption: 'Работу подставляют как разность теплот. Чем больше доля холодильника, тем меньше КПД.',
      formula: '\\eta = \\frac{Q_1 - Q_2}{Q_1}',
      hl: ['Q_2'],
      params: { Q1: 500, q: 60, ...ON, form: 2 },
    },
    {
      chapter: 'пример',
      kind: 'example',
      caption: 'Двигатель получил теплоту от нагревателя и отдал часть холодильнику. Найдём КПД.',
      given: ['Q_1 = 400\\ Дж', 'Q_2 = 300\\ Дж'],
      steps: [
        'A = Q_1 - Q_2 = 400 - 300 = 100\\ Дж',
        '\\eta = \\frac{A}{Q_1}',
        '\\eta = \\frac{100}{400} = 0{,}25',
        '\\eta = 25\\%',
      ],
      params: { Q1: 400, q: 75, ...ON, form: 1 },
    },
    {
      chapter: 'главное',
      kind: 'summary',
      caption: 'Запомни, что показывает КПД и почему он меньше ста процентов.',
      points: [
        'КПД — доля теплоты нагревателя, ставшая работой: $\\eta = \\frac{A}{Q_1}$.',
        'Считают и так: $\\eta = \\frac{Q_1 - Q_2}{Q_1}$.',
        'КПД всегда меньше 100 %: часть теплоты $Q_2$ уходит холодильнику.',
        'Потолок у идеального двигателя Карно: $\\eta_{max} = \\frac{T_1 - T_2}{T_1}$.',
      ],
      params: { Q1: 500, q: 40, ...ON, form: 1 },
    },
  ],
  quiz: [
    {
      q: 'Что показывает КПД теплового двигателя?',
      options: ['Сколько теплоты ушло холодильнику', 'Какая доля теплоты нагревателя стала работой', 'На сколько нагреватель горячее холодильника'],
      correct: 1,
      why: 'КПД $\\eta = \\frac{A}{Q_1}$: какая доля полученной теплоты превратилась в полезную работу.',
    },
    {
      q: 'Теплоту от нагревателя не меняли, а холодильнику стали отдавать меньше. Что с КПД?',
      options: ['Упадёт', 'Вырастет', 'Не изменится'],
      correct: 1,
      why: '$\\eta = \\frac{Q_1 - Q_2}{Q_1}$. Меньше теплоты ушло холодильнику — больше осталось на работу, КПД выше.',
    },
    {
      q: 'Полезная работа 100 Дж, от нагревателя получено 400 Дж. Чему равен КПД?',
      options: ['400 %', '25 %', '4 %'],
      correct: 1,
      why: '$\\eta = \\frac{100}{400} = 0{,}25$, то есть 25 %. В работу пошла четверть теплоты.',
    },
  ],
  controls: [
    { key: 'Q1', label: 'Теплота от нагревателя Q₁', min: 200, max: 1000, step: 50, unit: 'Дж', digits: 0 },
    { key: 'q', label: 'Доля, отданная холодильнику Q₂/Q₁', min: 10, max: 95, step: 5, unit: '%', digits: 0 },
  ],
  Scene,
};
