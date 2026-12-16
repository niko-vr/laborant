import { Arrow, C, fadeIn, num, Stage } from '../../kit';
import { MathText } from '../../math';
import type { Explainer, SceneProps } from '../../types';
import { clamp, makeMols, molU, useAccum, useSmooth } from './common';

const MOLS = makeMols(24, 11);
const X0 = 36;
const W = 168;
const BOT = 248;
const R = 5.5;
const PER_L = 48;
const N0 = 10;
const V0 = 500;
const VOL0 = 2.5;
const GAUGE_X = 250;
const GAUGE_TOP = 96;
const GAUGE_H = 140;
const P_MAX = 6;
const TOP_WALL = 76;

function Scene({ params, t, beat }: SceneProps) {
  const free = beat === null;
  const on = (flag: number) => free || flag > 0;
  const pop = (flag: number) => (free ? 1 : flag > 0 ? fadeIn(t, 0.05, 0.45) : 0);

  const n = useSmooth(params.N, t, 0.3);
  const v = useSmooth(params.v, t, 0.3);
  const vol = useSmooth(params.V, t, 0.35);

  const h = PER_L * vol;
  const top = BOT - h;
  const lx = W - 2 * R;
  const ly = Math.max(14, h - 2 * R);
  const vPx = (90 * v) / 500;
  const px = useAccum(t, vPx / lx);
  const py = useAccum(t, vPx / ly);

  const p = (n / N0) * (v / V0) ** 2 * (VOL0 / vol);
  const gaugeH = GAUGE_H * (clamp(p, 0, P_MAX) / P_MAX);
  const nRel = params.N / params.V / (N0 / VOL0);
  const ax = X0 + W - 30;
  const arrowTip = Math.max(top - 30, TOP_WALL + 8);
  const showFormula = free || params.eq > 0 || params.eq2 > 0;
  const energyForm = !free && params.eq2 > 0;

  return (
    <Stage label="Молекулы газа в сосуде с поршнем">
      {showFormula && (
        <g opacity={free ? 1 : pop(energyForm ? params.eq2 : params.eq)}>
          <MathText
            x={14}
            y={26}
            size={16}
            tex={energyForm ? 'p = \\frac{2}{3} n \\bar{E}_к' : 'p = \\frac{1}{3} n m_0 \\bar{v^2}'}
          />
        </g>
      )}

      <rect x={X0} y={top} width={W} height={h} fill={C.paper} />
      <clipPath id="x-press-clip">
        <rect x={X0 + 1.5} y={top} width={W - 3} height={Math.max(h, 1)} />
      </clipPath>
      <g clipPath="url(#x-press-clip)">
        {MOLS.map((m, i) => {
          const op = clamp(n - i, 0, 1);
          if (op <= 0) return null;
          const [ux, uy] = molU(m, px, py);
          const x = X0 + R + ux * lx;
          const y = BOT - R - uy * ly;
          const hit = ux < 0.045 || ux > 0.955 || uy < 0.045 || uy > 0.955;
          return (
            <g key={i} opacity={op}>
              {hit && <circle cx={x} cy={y} r={R + 4} fill="none" stroke={C.spark} strokeWidth={2} opacity={0.7} />}
              <circle cx={x} cy={y} r={R} fill={hit ? C.spark : C.volt} stroke={C.ink} strokeWidth={1.5} />
            </g>
          );
        })}
      </g>

      <path d={`M${X0} ${TOP_WALL} V${BOT} H${X0 + W} V${TOP_WALL}`} fill="none" stroke={C.ink} strokeWidth={3.5} strokeLinecap="round" strokeLinejoin="round" />
      <rect x={X0 - 1} y={top - 9} width={W + 2} height={9} rx={2} fill={C.table} stroke={C.ink} strokeWidth={2.5} />
      <line x1={X0 + W / 2} y1={top - 9} x2={X0 + W / 2} y2={top - 28} stroke={C.ink} strokeWidth={3} strokeLinecap="round" />
      <rect x={X0 + W / 2 - 16} y={top - 34} width={32} height={7} rx={3} fill={C.ink2} />

      {on(params.labels) && (
        <g opacity={pop(params.labels)}>
          <circle cx={X0 + 18} cy={top + 18} r={11} fill={C.paper} stroke={C.line} strokeWidth={1.5} />
          <MathText x={X0 + 18} y={top + 22} anchor="middle" size={13} tex="n" />
        </g>
      )}

      {on(params.force) && (
        <g opacity={pop(params.force)}>
          <Arrow x1={ax} y1={top - 2} x2={ax} y2={arrowTip} color={C.spark} />
          <MathText x={ax + 8} y={(top - 2 + arrowTip) / 2 + 4} size={15} color={C.spark} tex="F" />
        </g>
      )}

      {on(params.gauge) && (
        <g opacity={pop(params.gauge)}>
          <MathText x={GAUGE_X + 13} y={GAUGE_TOP - 8} anchor="middle" size={15} color={C.volt} tex="p" />
          <rect x={GAUGE_X} y={GAUGE_TOP} width={26} height={GAUGE_H} rx={5} fill={C.paper} stroke={C.ink} strokeWidth={2.5} />
          <rect x={GAUGE_X + 3} y={GAUGE_TOP + GAUGE_H - gaugeH} width={20} height={Math.max(gaugeH - 3, 0)} rx={3} fill={C.volt} />
          <line
            x1={GAUGE_X - 6}
            x2={GAUGE_X + 32}
            y1={GAUGE_TOP + GAUGE_H * (1 - 1 / P_MAX)}
            y2={GAUGE_TOP + GAUGE_H * (1 - 1 / P_MAX)}
            stroke={C.ink2}
            strokeWidth={1.5}
            strokeDasharray="3 3"
          />
          {on(params.labels) && (
            <MathText x={GAUGE_X + 36} y={GAUGE_TOP + GAUGE_H * (1 - 1 / P_MAX) + 4} size={12} color={C.ink2} tex="p_0" />
          )}
        </g>
      )}

      {free && (
        <>
          <MathText x={14} y={282} size={14} color={C.ink2} tex={`n = ${num(nRel, 2)}\\,n_0`} />
          <MathText x={168} y={282} size={14} color={C.volt} tex={`p = ${num(p, 2)}\\,p_0`} />
        </>
      )}
    </Stage>
  );
}

const OFF = { force: 0, gauge: 0, labels: 0, eq: 0, eq2: 0 };
const ON = { force: 1, gauge: 1, labels: 1, eq: 1, eq2: 0 };

export const gasPressure: Explainer = {
  id: 'x-gas-pressure',
  grade: 'X',
  theme: 1,
  title: 'Основное уравнение молекулярно-кинетической теории идеального газа (без вывода)',
  initial: { N: 12, v: 500, V: 2.2, ...ON },
  glossary: {
    p: { name: 'давление газа', unit: 'Па' },
    p_0: { name: 'давление в начальном состоянии, по нему отмерена шкала', unit: 'Па' },
    n: { name: 'концентрация молекул — сколько их в одном кубометре', unit: 'м⁻³' },
    n_0: { name: 'концентрация в начальном состоянии', unit: 'м⁻³' },
    v: { name: 'скорость молекулы; черта над v² — средний квадрат скорости', unit: 'м/с' },
    N: { name: 'число молекул в сосуде' },
    E_к: { name: 'средняя кинетическая энергия одной молекулы', unit: 'Дж' },
    F: { name: 'сила ударов молекул о поршень', unit: 'Н' },
  },
  beats: [
    {
      chapter: 'явление',
      caption: 'Молекулы газа не сидят на месте: они беспорядочно летают и стукаются о стенки сосуда.',
      params: { N: 8, v: 420, V: 2.4, ...OFF },
    },
    {
      chapter: 'явление',
      caption: 'Каждый удар чуть толкает стенку. Ударов огромное множество — вместе они давят на поршень.',
      params: { N: 10, v: 480, V: 2.4, ...OFF, force: 1 },
    },
    {
      chapter: 'просто',
      caption: 'Как дождь по зонту: больше капель — сильнее давит. Густоту молекул называют концентрацией. Выше она — выше давление.',
      params: { N: 20, v: 480, V: 2.4, ...OFF, force: 1, gauge: 1, labels: 1 },
    },
    {
      chapter: 'просто',
      caption: 'Чем быстрее молекула, тем больнее удар. Быстрый мяч от стены отскакивает сильнее медленного — и чаще успевает ударить.',
      params: { N: 20, v: 680, V: 2.4, ...OFF, force: 1, gauge: 1, labels: 1 },
    },
    {
      chapter: 'просто',
      caption: 'Сожмём сосуд. Молекул столько же, а места меньше: в стенку они попадают чаще, и давление растёт.',
      params: { N: 20, v: 680, V: 1.7, ...OFF, force: 1, gauge: 1, labels: 1 },
    },
    {
      chapter: 'формула',
      kind: 'formula',
      caption: 'Давление складывается из концентрации, массы одной молекулы и среднего квадрата её скорости.',
      formula: 'p = \\frac{1}{3} n m_0 \\bar{v^2}',
      hl: ['p', 'n', 'm_0', 'v'],
      params: { N: 16, v: 560, V: 2, ...ON, eq2: 0 },
    },
    {
      chapter: 'формула',
      kind: 'formula',
      caption: 'Средний квадрат скорости — это энергия движения. Поэтому давление связано со средней энергией молекулы.',
      formula: 'p = \\frac{2}{3} n \\bar{E}_к',
      hl: ['E_к'],
      params: { N: 16, v: 560, V: 2, ...ON, eq: 0, eq2: 1 },
    },
    {
      chapter: 'пример',
      kind: 'example',
      caption: 'В сосуде газ. Известны концентрация, масса молекулы и средний квадрат скорости. Найдём давление.',
      given: ['n = 3 \\cdot 10^{25}\\ м^{-3}', 'm_0 = 5 \\cdot 10^{-26}\\ кг', '\\bar{v^2} = 2 \\cdot 10^{5}\\ м^2/с^2'],
      steps: [
        'p = \\frac{1}{3} n m_0 \\bar{v^2}',
        'n m_0 = 3 \\cdot 10^{25} \\cdot 5 \\cdot 10^{-26} = 1{,}5\\ кг/м^3',
        'n m_0 \\bar{v^2} = 1{,}5 \\cdot 2 \\cdot 10^{5} = 3 \\cdot 10^{5}',
        'p = \\frac{3 \\cdot 10^{5}}{3} = 10^{5}\\ Па',
      ],
      params: { N: 16, v: 560, V: 2, ...ON },
    },
    {
      chapter: 'главное',
      kind: 'summary',
      caption: 'Запомни, из чего складывается давление газа.',
      points: [
        'Давление — это частые удары молекул о стенки.',
        'Основное уравнение: $p = \\frac{1}{3} n m_0 \\bar{v^2}$.',
        'Скорость входит квадратом: молекулы вдвое быстрее — давление в четыре раза больше.',
        'Концентрация $n = \\frac{N}{V}$: сжали сосуд — давление выросло.',
        'Через энергию движения: $p = \\frac{2}{3} n \\bar{E}_к$.',
      ],
      params: { N: 18, v: 600, V: 1.9, ...ON },
    },
  ],
  quiz: [
    {
      q: 'Концентрацию молекул увеличили в 2 раза, скорости не меняли. Что с давлением?',
      options: ['Не изменилось', 'Выросло в 2 раза', 'Выросло в 4 раза'],
      correct: 1,
      why: 'В уравнении $p = \\frac{1}{3} n m_0 \\bar{v^2}$ давление прямо пропорционально концентрации $n$.',
    },
    {
      q: 'Среднюю квадратичную скорость молекул увеличили в 2 раза. Во сколько раз вырастет давление?',
      options: ['В 2 раза', 'В 4 раза', 'Не изменится'],
      correct: 1,
      why: 'Скорость входит квадратом. $2^2 = 4$, поэтому давление станет в четыре раза больше.',
    },
    {
      q: 'Газ сжали поршнем и не нагревали. Почему давление выросло?',
      options: ['Молекул стало больше', 'Тот же рой бьёт в стенку чаще: объём меньше', 'Молекулы стали тяжелее'],
      correct: 1,
      why: 'Число молекул прежнее, объём меньше, концентрация $n = \\frac{N}{V}$ растёт. Удары о стенку чаще.',
    },
  ],
  controls: [
    { key: 'N', label: 'Число молекул N', min: 4, max: 24, step: 1, digits: 0 },
    { key: 'v', label: 'Средняя скорость молекул', min: 300, max: 700, step: 10, unit: 'м/с', digits: 0 },
    { key: 'V', label: 'Объём газа V', min: 1.2, max: 3, step: 0.1, unit: 'л', digits: 1 },
  ],
  Scene,
};
