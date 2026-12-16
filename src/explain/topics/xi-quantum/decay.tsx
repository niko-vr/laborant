import { C, fadeIn, Graph, Label, num, Stage } from '../../kit';
import { MathText } from '../../math';
import type { Explainer, SceneProps } from '../../types';
import { lcg } from './util';

const COLS = 16;
const ROWS = 5;
const CELL = 20;
const GX = 30;
const GY = 48;
const PX0 = 52;
const PW = 270;
const PY = 178;
const PH = 78;
const THETA_MAX = 4;
const LOOP = 4.7;
const FLASH = 0.09;

/** Моменты распада ядер в единицах T½: N(θ) = N₀·2^(−θ) в среднем, но у каждого ядра момент случайный. */
const DECAY_AT = (() => {
  const rnd = lcg(19);
  return Array.from({ length: COLS * ROWS }, () => -Math.log2(1 - rnd() * 0.999));
})();

const px = (th: number) => PX0 + (th / THETA_MAX) * PW;

function thetaOf(run: number, t: number, T: number, free: boolean) {
  if (free) return (t / T) % LOOP;
  if (run <= 0) return 0;
  if (run === 1) return Math.min(1, t / 2.8);
  if (run === 2) return 1;
  if (run === 3) return 1 + Math.min(1, t / 2.8);
  if (run === 4) return 2 + Math.min(1.4, t / 2.2);
  return 2;
}

function Scene({ params, t, beat }: SceneProps) {
  const { T, N0, run, graph, half, quarter, law } = params;
  const free = beat === null;
  const theta = thetaOf(run, t, T, free);
  const times = DECAY_AT.slice(0, N0);
  const alive = times.filter((d) => d > theta).length;
  const graphOn = free || graph > 0;
  const halfOn = free || half > 0;
  const quarterOn = free || quarter > 0;
  const lawOn = free || law > 0;
  const graphA = free ? 1 : fadeIn(t, 0.08, 0.45);

  const trace: [number, number][] = [];
  for (let th = 0; th < theta; th += 0.025) trace.push([th, times.filter((d) => d > th).length]);
  trace.push([theta, alive]);
  const theory: [number, number][] = [];
  for (let th = 0; th <= THETA_MAX + 0.001; th += 0.1) theory.push([th, N0 * Math.pow(2, -th)]);

  const py = (n: number) => PY + PH - (n / N0) * PH;

  return (
    <Stage label="Радиоактивный распад ядер и график N(t)">
      {lawOn && (
        <g opacity={graphA}>
          <MathText halo x={12} y={20} size={14} tex={"N = N_0 \\cdot 2^{-t/T_{½}}"} />
        </g>
      )}

      {times.map((d, i) => {
        const cx = GX + (i % COLS) * CELL;
        const cy = GY + Math.floor(i / COLS) * CELL;
        const born = free || run > 0 ? 1 : fadeIn(t, 0.02 * (i % COLS) + 0.04 * Math.floor(i / COLS), 0.35);
        const gone = d <= theta;
        const since = (theta - d) / FLASH;
        return (
          <g key={i} opacity={born}>
            {gone ? (
              <circle cx={cx} cy={cy} r={5.5} fill={C.table} stroke={C.muted} strokeWidth={2} />
            ) : (
              <circle cx={cx} cy={cy} r={7.5} fill={C.spark} stroke={C.ink} strokeWidth={2} />
            )}
            {gone && since < 1 && since >= 0 && <circle cx={cx} cy={cy} r={7 + 9 * since} fill="none" stroke={C.spark} strokeWidth={2.5} opacity={1 - since} />}
          </g>
        );
      })}

      <circle cx={GX} cy={GY + ROWS * CELL + 6} r={5.5} fill={C.spark} stroke={C.ink} strokeWidth={2} />
      <Label x={GX + 10} y={GY + ROWS * CELL + 10} size={12} color={C.ink2}>
        целые
      </Label>
      <circle cx={GX + 78} cy={GY + ROWS * CELL + 6} r={4.5} fill={C.table} stroke={C.muted} strokeWidth={2} />
      <Label x={GX + 88} y={GY + ROWS * CELL + 10} size={12} color={C.ink2}>
        распались
      </Label>
      {free && <MathText x={348} y={GY + ROWS * CELL + 10} anchor="end" size={13} tex={`N = ${alive}`} />}

      {graphOn && (
        <g opacity={graphA}>
          <Graph x={PX0} y={PY} w={PW} h={PH} xMax={THETA_MAX} yMin={0} yMax={N0} xLabel="" yLabel="" series={[{ points: trace, color: C.spark }]} />
          {[1, 2, 3].map((k) => (
            <g key={k}>
              <line x1={px(k)} x2={px(k)} y1={PY + PH} y2={PY + PH + 5} stroke={C.ink2} strokeWidth={1.5} />
              <MathText x={px(k)} y={PY + PH + 18} anchor="middle" size={11} color={C.ink2} tex={k === 1 ? 'T_{½}' : `${k}T_{½}`} />
            </g>
          ))}
          <MathText x={PX0 + PW + 10} y={PY + PH + 4} size={13} color={C.ink2} tex={"t"} />
          <MathText x={PX0 - 4} y={PY + 4} size={11} anchor="end" color={C.ink2} tex={"N_0"} />
        </g>
      )}

      {lawOn && graphOn && (
        <g opacity={graphA}>
          <polyline points={theory.map(([a, n]) => `${px(a)},${py(n)}`).join(' ')} fill="none" stroke={C.volt} strokeWidth={2.4} strokeDasharray="5 5" strokeLinecap="round" />
        </g>
      )}

      {[
        { k: 1, on: halfOn },
        { k: 2, on: quarterOn },
      ].map(({ k, on }) => {
        if (!on || !graphOn) return null;
        const n = N0 * Math.pow(2, -k);
        const a = free ? 1 : fadeIn(t, 0.15, 0.4);
        return (
          <g key={k} opacity={a}>
            <line x1={PX0} x2={px(k)} y1={py(n)} y2={py(n)} stroke={C.volt} strokeWidth={1.8} strokeDasharray="3 4" strokeLinecap="round" />
            <line x1={px(k)} x2={px(k)} y1={py(n)} y2={PY + PH} stroke={C.volt} strokeWidth={1.8} strokeDasharray="3 4" strokeLinecap="round" />
            <circle cx={px(k)} cy={py(n)} r={4.5} fill={C.volt} stroke={C.ink} strokeWidth={1.5} />
            <MathText x={PX0 - 4} y={py(n) + 4} size={11} anchor="end" color={C.volt} tex={k === 1 ? 'N_0/2' : 'N_0/4'} />
          </g>
        );
      })}

      {free && graphOn && (
        <MathText x={PX0 + PW} y={PY - 8} anchor="end" size={12} color={C.ink2} tex={`t = ${num(theta * T, 1)}\\ \\text{с}`} />
      )}
    </Stage>
  );
}

const ON = { run: 5, graph: 1, half: 1, quarter: 1, law: 1 };

export const decay: Explainer = {
  id: 'xi-decay',
  grade: 'XI',
  theme: 7,
  title: 'Закон радиоактивного распада',
  initial: { T: 4.5, N0: 80, ...ON },
  glossary: {
    N: { name: 'число ядер, которые ещё не распались' },
    n: { name: 'сколько прошло периодов полураспада' },
  },
  beats: [
    {
      chapter: 'явление',
      caption: 'Перед нами нестабильные ядра. Каждое может распасться, но в какой миг — неизвестно.',
      params: { T: 4.5, N0: 80, run: 0, graph: 0, half: 0, quarter: 0, law: 0 },
    },
    {
      chapter: 'явление',
      caption: 'Время пошло, ядра гаснут вразнобой. Какое следующее — угадать нельзя, это случайность.',
      params: { T: 4.5, N0: 80, run: 1, graph: 1, half: 0, quarter: 0, law: 0 },
    },
    {
      chapter: 'просто',
      caption: 'Период полураспада — как таймер половины: за это время распадается примерно половина ядер.',
      params: { T: 4.5, N0: 80, run: 2, graph: 1, half: 1, quarter: 0, law: 0 },
    },
    {
      chapter: 'просто',
      caption: 'Ещё один такой промежуток забирает половину уже от оставшихся, а не от начального числа.',
      params: { T: 4.5, N0: 80, run: 3, graph: 1, half: 1, quarter: 1, law: 0 },
    },
    {
      chapter: 'просто',
      caption: 'Поэтому график не прямая, а горка всё положе: каждый раз делим пополам то, что ещё цело.',
      params: { T: 4.5, N0: 80, run: 4, graph: 1, half: 1, quarter: 1, law: 1 },
    },
    {
      chapter: 'формула',
      kind: 'formula',
      caption: 'Число уцелевших ядер описывает закон радиоактивного распада.',
      formula: 'N = N_0 \\cdot 2^{-\\frac{t}{T_{½}}}',
      hl: ['N', 'N_0', 'T_½'],
      params: { T: 4.5, N0: 80, ...ON },
    },
    {
      chapter: 'формула',
      kind: 'formula',
      caption: 'Удобно считать целыми периодами: два периода — в четыре раза меньше, три — в восемь.',
      formula: 'N = \\frac{N_0}{2^{n}}',
      hl: ['n'],
      params: { T: 4.5, N0: 80, ...ON },
    },
    {
      chapter: 'пример',
      kind: 'example',
      caption: 'У йода-131 период полураспада 8 суток. Сколько ядер останется через 24 суток?',
      given: ['N_0 = 1{,}6 \\cdot 10^{20}', 'T_{½} = 8\\ \\text{сут}', 't = 24\\ \\text{сут}'],
      steps: [
        'n = \\frac{t}{T_{½}} = \\frac{24}{8} = 3',
        'N = \\frac{N_0}{2^{n}}',
        '2^{3} = 8',
        'N = \\frac{1{,}6 \\cdot 10^{20}}{8} = 2{,}0 \\cdot 10^{19}',
      ],
      params: { T: 4.5, N0: 80, ...ON },
    },
    {
      chapter: 'главное',
      kind: 'summary',
      caption: 'Запомни закон радиоактивного распада.',
      points: [
        'Одно ядро распадается случайно: момент заранее не предсказать.',
        'За период полураспада остаётся примерно половина, потом половина от оставшихся.',
        'Закон: $N = N_0 \\cdot 2^{-t/T_{½}}$.',
        'Прошло $n$ периодов — ядер меньше в $2^n$ раз.',
      ],
      params: { T: 4.5, N0: 80, ...ON },
    },
  ],
  quiz: [
    {
      q: 'Почему нельзя предсказать, какое ядро распадётся следующим?',
      options: ['Распад каждого ядра случаен', 'Мы ещё не знаем период полураспада', 'Ядра слишком быстро движутся'],
      correct: 0,
      why: 'У отдельного ядра нет расписания, есть только вероятность. Закон распада говорит о большом числе ядер, а не о конкретном.',
    },
    {
      q: 'Прошло два периода полураспада. Какая доля ядер ещё не распалась?',
      options: ['Около четверти', 'Около половины', 'Почти все'],
      correct: 0,
      why: 'За каждый период остаётся половина от оставшихся. После двух периодов $N = N_0/4$.',
    },
    {
      q: 'Период полураспада 8 суток, прошло 24 суток. Во сколько раз меньше стало ядер?',
      options: ['В 3 раза', 'В 8 раз', 'В 24 раза'],
      correct: 1,
      why: 'Прошло $24/8 = 3$ периода. Ядер меньше в $2^3 = 8$ раз: каждый период делит число пополам, а не вычитает срок.',
    },
  ],
  controls: [
    { key: 'T', label: 'Период полураспада $T_{½}$', min: 1.5, max: 6, step: 0.5, unit: 'с', digits: 1 },
    { key: 'N0', label: 'Начальное число ядер $N_0$', min: 20, max: 80, step: 10, digits: 0 },
  ],
  Scene,
};
