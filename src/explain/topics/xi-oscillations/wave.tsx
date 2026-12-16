import { Arrow, C, num, Stage } from '../../kit';
import { MathText } from '../../math';
import type { Explainer, SceneProps } from '../../types';
import { flagOn } from './helpers';

const X0 = 22;
const XR = 346;
const CY = 148;
const AMP = 32;
const SCALE = 38;
const DOT_STEP = 22;
const TRACK_X = X0 + 150;
const SETTLED = 10;

const mod = (a: number, n: number) => ((a % n) + n) % n;

function Scene({ params, t, beat }: SceneProps) {
  const { v, T, dots, speed, lam, run, eq, full } = params;
  const free = beat === null;
  const dotsA = flagOn(dots, free, t);
  const speedA = flagOn(speed, free, t);
  const lamA = flagOn(lam, free, t);
  const runA = flagOn(run, free, t);
  const eqA = flagOn(eq, free, t);

  const lambda = v * T;
  const lamPx = lambda * SCALE;
  const omega = (2 * Math.PI) / T;
  const tw = free || full > 0 ? t + SETTLED : t;
  const front = Math.min(v * SCALE * tw, XR - X0);
  const u = (d: number) => AMP * Math.sin(omega * tw - (2 * Math.PI * d) / lamPx);

  const rope: string[] = [];
  const steps = 160;
  for (let i = 0; i <= steps; i += 1) {
    const d = (i / steps) * front;
    rope.push(`${X0 + d},${CY - u(d)}`);
  }

  const particles: number[] = [];
  for (let d = DOT_STEP; d < front - 8; d += DOT_STEP) particles.push(d);
  const trackD = TRACK_X - X0;
  const trackOn = trackD < front - 6;

  let c1 = mod(v * SCALE * tw - lamPx / 4, lamPx);
  while (c1 < 24) c1 += lamPx;
  const crestEnd = X0 + c1 + lamPx;
  const bracketOk = crestEnd <= XR - 4 && c1 + lamPx <= front;
  const bracketY = CY - AMP - 18;
  const tau = mod(tw, T);
  const runPx = v * SCALE * tau;
  const arrowY = CY + AMP + 22;

  return (
    <Stage label="Поперечная волна на верёвке">
      <line x1={X0} x2={XR} y1={CY} y2={CY} stroke={C.line} strokeWidth={2} strokeDasharray="4 5" />
      <line x1={X0} x2={X0} y1={CY - AMP - 8} y2={CY + AMP + 8} stroke={C.line} strokeWidth={2} />
      {front > 1 && <polyline points={rope.join(' ')} fill="none" stroke={C.volt} strokeWidth={3} strokeLinecap="round" strokeLinejoin="round" />}
      <circle cx={X0} cy={CY - u(0)} r={8} fill={C.spark} stroke={C.ink} strokeWidth={2.5} />

      {eqA > 0 && (
        <g opacity={eqA}>
          <MathText halo x={14} y={24} size={15} tex={"\\lambda = vT"} />
        </g>
      )}

      {speedA > 0 && (
        <g opacity={speedA}>
          <Arrow x1={248} y1={40} x2={312} y2={40} color={C.ok} />
          <MathText x={318} y={44} size={14} color={C.ok} tex="v" />
        </g>
      )}

      {dotsA > 0 && (
        <g opacity={dotsA}>
          {particles.map((d) => (
            <circle key={d} cx={X0 + d} cy={CY - u(d)} r={3.5} fill={C.ink} />
          ))}
          {trackOn && (
            <g>
              <line x1={TRACK_X} x2={TRACK_X} y1={CY - AMP - 6} y2={CY + AMP + 8} stroke={C.spark} strokeWidth={1.5} strokeDasharray="3 4" strokeLinecap="round" />
              <circle cx={TRACK_X} cy={CY - u(trackD)} r={7} fill={C.spark} stroke={C.ink} strokeWidth={2.5} />
            </g>
          )}
        </g>
      )}

      {lamA > 0 && bracketOk && (
        <g opacity={lamA}>
          <line x1={X0 + c1} x2={crestEnd} y1={bracketY} y2={bracketY} stroke={C.violet} strokeWidth={2.5} strokeLinecap="round" />
          <line x1={X0 + c1} x2={X0 + c1} y1={bracketY - 5} y2={CY - AMP - 2} stroke={C.violet} strokeWidth={1.6} strokeDasharray="3 4" strokeLinecap="round" />
          <line x1={crestEnd} x2={crestEnd} y1={bracketY - 5} y2={CY - AMP - 2} stroke={C.violet} strokeWidth={1.6} strokeDasharray="3 4" strokeLinecap="round" />
          <circle cx={X0 + c1} cy={CY - AMP} r={4} fill={C.violet} stroke={C.ink} strokeWidth={1.5} />
          <circle cx={crestEnd} cy={CY - AMP} r={4} fill={C.violet} stroke={C.ink} strokeWidth={1.5} />
          <MathText x={(X0 + c1 + crestEnd) / 2} y={bracketY - 6} anchor="middle" size={15} color={C.violet} tex={"\\lambda"} />
        </g>
      )}

      {runA > 0 && bracketOk && (
        <g opacity={runA}>
          <line x1={crestEnd - runPx} x2={crestEnd - runPx} y1={CY + AMP + 6} y2={arrowY + 6} stroke={C.ok} strokeWidth={2} strokeLinecap="round" />
          {runPx > 8 && <Arrow x1={crestEnd - runPx} y1={arrowY} x2={crestEnd} y2={arrowY} color={C.ok} width={3} />}
          <line x1={crestEnd} x2={crestEnd} y1={CY - AMP + 8} y2={arrowY + 6} stroke={C.ok} strokeWidth={1.5} strokeDasharray="3 4" strokeLinecap="round" />
        </g>
      )}

      {(free || lamA > 0) && (
        <g opacity={free ? 1 : lamA}>
          <MathText x={14} y={292} size={13} color={C.ok} tex={`v = ${num(v, 2)}\\ \\text{м/с}`} />
          <MathText x={128} y={292} size={13} color={C.spark} tex={`\\nu = ${num(1 / T, 2)}\\ \\text{Гц}`} />
          <MathText x={242} y={292} size={13} color={C.violet} tex={`\\lambda = ${num(lambda, 2)}\\ \\text{м}`} />
        </g>
      )}
    </Stage>
  );
}

const ON = { dots: 1, speed: 1, lam: 1, run: 1, eq: 1, full: 1 };

export const wave: Explainer = {
  id: 'xi-wave',
  grade: 'XI',
  theme: 1,
  title: 'Частота, длина, скорость распространения волны и связь между ними',
  initial: { v: 2, T: 1, ...ON },
  glossary: {
    v: { name: 'скорость волны', unit: 'м/с' },
    λ: { name: 'длина волны — расстояние между соседними гребнями', unit: 'м' },
    T: { name: 'период колебаний частиц', unit: 'с' },
    ν: { name: 'частота колебаний частиц', unit: 'Гц' },
  },
  beats: [
    {
      chapter: 'явление',
      caption: 'Качаем конец верёвки вверх-вниз — по ней бежит волна.',
      params: { v: 2, T: 1, dots: 0, speed: 0, lam: 0, run: 0, eq: 0, full: 0 },
    },
    {
      chapter: 'явление',
      caption: 'Частицы ходят вверх-вниз, а гребень бежит вправо. Вперёд передаётся колебание, не сама верёвка.',
      params: { v: 2, T: 1, dots: 1, speed: 1, lam: 0, run: 0, eq: 0, full: 1 },
    },
    {
      chapter: 'просто',
      caption: 'Расстояние между соседними гребнями — длина волны. Это как длина одного шага волны.',
      params: { v: 2, T: 1, dots: 1, speed: 1, lam: 1, run: 0, eq: 0, full: 1 },
    },
    {
      chapter: 'просто',
      caption: 'За время одного колебания гребень проходит ровно одну длину волны. Период — время шага, длина волны — его длина.',
      params: { v: 2, T: 1, dots: 1, speed: 1, lam: 1, run: 1, eq: 0, full: 1 },
    },
    {
      chapter: 'просто',
      caption: 'Качаем чаще — период меньше, гребни ближе друг к другу. Скорость волны та же, а длина короче.',
      params: { v: 2, T: 0.6, dots: 1, speed: 1, lam: 1, run: 1, eq: 0, full: 1 },
    },
    {
      chapter: 'формула',
      kind: 'formula',
      caption: 'За период T волна проходит расстояние λ. Отсюда связь скорости, периода и длины волны.',
      formula: '\\lambda = vT',
      hl: ['λ', 'v', 'T'],
      params: { v: 2, T: 1, dots: 1, speed: 1, lam: 1, run: 1, eq: 1, full: 1 },
    },
    {
      chapter: 'формула',
      kind: 'formula',
      caption: 'Частота — сколько колебаний в секунду. Чем она больше при той же скорости, тем короче волна.',
      formula: '\\lambda = \\frac{v}{\\nu},\\ \\nu = \\frac{1}{T}',
      hl: ['λ', 'ν', 'v', 'T'],
      params: { v: 2, T: 1, dots: 1, speed: 1, lam: 1, run: 1, eq: 1, full: 1 },
    },
    {
      chapter: 'пример',
      kind: 'example',
      caption: 'Волна бежит по верёвке со скоростью 2,5 м/с, период колебаний 0,8 с. Найдём частоту и длину волны.',
      given: ['v = 2{,}5\\ \\text{м/с}', 'T = 0{,}8\\ \\text{с}'],
      steps: [
        '\\nu = \\frac{1}{T} = \\frac{1}{0{,}8} = 1{,}25\\ \\text{Гц}',
        '\\lambda = vT = 2{,}5 \\cdot 0{,}8 = 2\\ \\text{м}',
        '\\lambda = \\frac{v}{\\nu} = \\frac{2{,}5}{1{,}25} = 2\\ \\text{м}',
      ],
      params: { v: 2.5, T: 0.8, dots: 1, speed: 1, lam: 1, run: 1, eq: 1, full: 1 },
    },
    {
      chapter: 'главное',
      kind: 'summary',
      caption: 'Запомни, как связаны частота, длина и скорость волны.',
      points: [
        'В поперечной волне частицы колеблются поперёк направления, куда бежит волна.',
        'Длина волны $\\lambda$ — расстояние между соседними гребнями.',
        'За один период гребень проходит одну длину волны: $\\lambda = vT$.',
        'То же через частоту: $\\lambda = v/\\nu$, потому что $\\nu = 1/T$.',
      ],
      params: { v: 2, T: 1, ...ON },
    },
  ],
  quiz: [
    {
      q: 'Скорость волны не изменилась, а частоту колебаний увеличили. Что станет с длиной волны?',
      options: ['Станет больше', 'Станет меньше', 'Не изменится'],
      correct: 1,
      why: '$\\lambda = v/\\nu$. Частота в знаменателе: чаще качаем конец — гребни оказываются ближе друг к другу.',
    },
    {
      q: 'Волна на верёвке бежит вправо. Куда движутся сами частицы верёвки?',
      options: ['Вправо, вместе с волной', 'Вверх и вниз', 'По кругу вслед за гребнем'],
      correct: 1,
      why: 'Это поперечная волна: частицы колеблются поперёк направления волны. Вперёд передаётся колебание, а не куски верёвки.',
    },
    {
      q: 'Скорость волны 2,5 м/с, период 0,8 с. Чему равна длина волны?',
      options: ['2 м', '3,3 м', '0,32 м'],
      correct: 0,
      why: '$\\lambda = vT = 2{,}5 \\cdot 0{,}8 = 2$ м.',
    },
  ],
  controls: [
    { key: 'v', label: 'Скорость волны $v$', min: 1.5, max: 3, step: 0.25, unit: 'м/с', digits: 2 },
    { key: 'T', label: 'Период колебаний $T$', min: 0.6, max: 1.3, step: 0.1, unit: 'с', digits: 1 },
  ],
  Scene,
};
