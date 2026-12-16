import { Arrow, C, Graph, num, Stage } from '../../kit';
import { MathText } from '../../math';
import type { Explainer, SceneProps } from '../../types';
import { flagOn } from './helpers';

const CX = 78;
const CY = 150;
const SCALE = 12;
const SHADOW_X = 172;
const GRAPH_X = 198;
const GRAPH_Y = 72;
const GRAPH_W = 142;
const GRAPH_H = 124;
const WINDOW = 4;

function Scene({ params, t, beat }: SceneProps) {
  const { A, T, phi, shadow, graph, amp, period, phase, eq, full } = params;
  const free = beat === null;
  const R = A * SCALE;
  const omega = (2 * Math.PI) / T;
  const theta = omega * t + phi * Math.PI;
  const px = CX + R * Math.cos(theta);
  const py = CY - R * Math.sin(theta);
  const shadowA = flagOn(shadow, free, t);
  const graphA = flagOn(graph, free, t);
  const ampA = flagOn(amp, free, t);
  const periodA = flagOn(period, free, t);
  const phaseA = flagOn(phase, free, t);
  const eqA = flagOn(eq, free, t);
  const prefill = free || full > 0;

  const trace: [number, number][] = [];
  const span = prefill ? WINDOW : Math.min(WINDOW, t);
  const n = 160;
  for (let k = 0; k <= n; k += 1) {
    const age = (k / n) * span;
    trace.push([age, A * Math.sin(omega * (t - age) + phi * Math.PI)]);
  }

  const ph = Math.min(Math.max(phi, 0) * Math.PI, Math.PI * 1.995);
  const large = ph > Math.PI ? 1 : 0;
  const arcR = 22;
  const ax = CX + arcR * Math.cos(ph);
  const ay = CY - arcR * Math.sin(ph);
  const phaseX = Math.min(CX + R * 0.45 + 8, 148);
  const phaseY = Math.max(36, CY - R - 16);

  const tW = Math.min(GRAPH_W, (T / WINDOW) * GRAPH_W);

  return (
    <Stage label="Точка на окружности и её тень — гармонические колебания">
      <circle cx={CX} cy={CY} r={R} fill="none" stroke={C.line} strokeWidth={2} />
      <line x1={CX - 66} x2={CX + 66} y1={CY} y2={CY} stroke={C.line} />
      <line x1={CX} y1={CY - 66} x2={CX} y2={CY + 66} stroke={C.line} />
      <line x1={CX} y1={CY} x2={px} y2={py} stroke={C.ink2} strokeWidth={1.5} />
      <circle cx={px} cy={py} r={8} fill={C.spark} stroke={C.ink} strokeWidth={2} />

      {ampA > 0 && (
        <g opacity={ampA}>
          <Arrow x1={CX} y1={CY} x2={CX} y2={CY - R} color={C.spark} />
          <MathText x={CX - 14} y={CY - R + 4} anchor="end" size={14} color={C.spark} tex="A" />
        </g>
      )}

      {phaseA > 0 && phi > 0.04 && (
        <g opacity={phaseA}>
          <path d={`M${CX + arcR} ${CY} A${arcR} ${arcR} 0 ${large} 0 ${ax} ${ay}`} fill="none" stroke={C.violet} strokeWidth={2.5} />
          <MathText x={phaseX} y={phaseY} anchor="middle" size={13} color={C.violet} tex={"\\varphi_0"} />
        </g>
      )}

      {shadowA > 0 && (
        <g opacity={shadowA}>
          <line x1={SHADOW_X} y1={CY - 72} x2={SHADOW_X} y2={CY + 72} stroke={C.ink2} strokeWidth={2} />
          <line x1={px} y1={py} x2={SHADOW_X} y2={py} stroke={C.muted} strokeDasharray="3 4" />
          <circle cx={SHADOW_X} cy={py} r={9} fill={C.volt} stroke={C.ink} strokeWidth={2} />
          <MathText x={SHADOW_X} y={CY + 88} anchor="middle" size={13} color={C.ink2} tex="x" />
        </g>
      )}

      {graphA > 0 && (
        <g opacity={graphA}>
          <Graph x={GRAPH_X} y={GRAPH_Y} w={GRAPH_W} h={GRAPH_H} xMax={WINDOW} yMin={-6} yMax={6} xLabel="" yLabel="" series={[{ points: trace, color: C.volt }]} />
          <MathText x={GRAPH_X + 2} y={GRAPH_Y - 2} size={12} color={C.ink2} tex="x" />
          <MathText x={GRAPH_X + GRAPH_W - 2} y={GRAPH_Y + GRAPH_H / 2 + 14} anchor="end" size={12} color={C.ink2} tex="t" />
        </g>
      )}

      {periodA > 0 && graphA > 0 && tW > 10 && (
        <g opacity={periodA}>
          <line x1={GRAPH_X} x2={GRAPH_X + tW} y1={GRAPH_Y + GRAPH_H + 12} y2={GRAPH_Y + GRAPH_H + 12} stroke={C.ok} strokeWidth={3} />
          <line x1={GRAPH_X} x2={GRAPH_X} y1={GRAPH_Y + GRAPH_H + 6} y2={GRAPH_Y + GRAPH_H + 18} stroke={C.ok} strokeWidth={3} />
          <line x1={GRAPH_X + tW} x2={GRAPH_X + tW} y1={GRAPH_Y + GRAPH_H + 6} y2={GRAPH_Y + GRAPH_H + 18} stroke={C.ok} strokeWidth={3} />
          <MathText
            x={tW < 40 ? GRAPH_X + tW + 8 : GRAPH_X + tW / 2}
            y={GRAPH_Y + GRAPH_H + 28}
            anchor={tW < 40 ? 'start' : 'middle'}
            size={13}
            color={C.ok}
            tex="T"
          />
        </g>
      )}

      {eqA > 0 && (
        <g opacity={eqA}>
          <MathText halo x={12} y={22} size={14} tex={"x = A\\sin(\\omega t + \\varphi_0)"} />
        </g>
      )}

      {free && (
        <>
          <MathText x={12} y={268} size={14} color={C.volt} tex={`\\nu = ${num(1 / T, 2)}\\ \\text{Гц}`} />
          <MathText x={12} y={290} size={14} color={C.ink2} tex={`\\omega = ${num(omega, 2)}\\ \\text{рад/с}`} />
        </>
      )}
    </Stage>
  );
}

const ON = { shadow: 1, graph: 1, amp: 1, period: 1, phase: 1, eq: 1, full: 1 };

export const harmonic: Explainer = {
  id: 'xi-harmonic',
  grade: 'XI',
  theme: 1,
  title: 'Гармонические колебания',
  initial: { A: 4, T: 2, phi: 0.25, ...ON },
  glossary: {
    x: { name: 'смещение тени от середины', unit: 'м' },
    A: { name: 'амплитуда — наибольшее смещение', unit: 'м' },
    ω: { name: 'угловая частота — как быстро растёт угол поворота', unit: 'рад/с' },
  },
  beats: [
    {
      chapter: 'явление',
      caption: 'Точка равномерно бежит по окружности. Следи только за ней.',
      params: { A: 4, T: 2, phi: 0, shadow: 0, graph: 0, amp: 0, period: 0, phase: 0, eq: 0, full: 0 },
    },
    {
      chapter: 'явление',
      caption: 'Её тень на прямой ходит туда-сюда. Такое движение и есть колебание.',
      params: { A: 4, T: 2, phi: 0, shadow: 1, graph: 0, amp: 0, period: 0, phase: 0, eq: 0, full: 0 },
    },
    {
      chapter: 'просто',
      caption: 'Запишем, где тень в каждый миг. Получается плавная волна — синусоида. Такие колебания называют гармоническими.',
      params: { A: 4, T: 2, phi: 0, shadow: 1, graph: 1, amp: 0, period: 0, phase: 0, eq: 0, full: 0 },
    },
    {
      chapter: 'просто',
      caption: 'Радиус окружности — это амплитуда: как далеко качели отходят от середины.',
      params: { A: 5, T: 2, phi: 0, shadow: 1, graph: 1, amp: 1, period: 0, phase: 0, eq: 0, full: 1 },
    },
    {
      chapter: 'просто',
      caption: 'Время одного оборота — период. За это время тень возвращается туда, откуда вышла.',
      params: { A: 4, T: 2, phi: 0, shadow: 1, graph: 1, amp: 1, period: 1, phase: 0, eq: 0, full: 1 },
    },
    {
      chapter: 'формула',
      kind: 'formula',
      caption: 'Смещение складывается из амплитуды и угла. Угол старта — начальная фаза: колебание начинается не обязательно из нуля.',
      formula: 'x = A\\sin(\\omega t + \\varphi_0)',
      hl: ['x', 'A', 'φ_0'],
      params: { A: 4, T: 2, phi: 0.5, shadow: 1, graph: 1, amp: 1, period: 1, phase: 1, eq: 1, full: 1 },
    },
    {
      chapter: 'формула',
      kind: 'formula',
      caption: 'Угловая частота показывает, насколько быстро растёт угол. За один период точка делает полный оборот.',
      formula: '\\omega = \\frac{2\\pi}{T} = 2\\pi\\nu',
      hl: ['ω', 'T', 'ν'],
      params: { A: 4, T: 2, phi: 0.5, shadow: 1, graph: 1, amp: 1, period: 1, phase: 1, eq: 1, full: 1 },
    },
    {
      chapter: 'формула',
      kind: 'formula',
      caption: 'Частота — сколько полных колебаний укладывается в одну секунду.',
      formula: '\\nu = \\frac{1}{T}',
      hl: ['ν', 'T'],
      params: { A: 4, T: 2, phi: 0, shadow: 1, graph: 1, amp: 1, period: 1, phase: 0, eq: 1, full: 1 },
    },
    {
      chapter: 'пример',
      kind: 'example',
      caption: 'Колебание задано уравнением. Найдём амплитуду, период и частоту.',
      given: ['x = 0{,}04\\sin(5\\pi t)\\ \\text{м}'],
      steps: [
        'A = 0{,}04\\ \\text{м},\\ \\omega = 5\\pi\\ \\text{рад/с},\\ \\varphi_0 = 0',
        'T = \\frac{2\\pi}{\\omega} = \\frac{2\\pi}{5\\pi} = 0{,}4\\ \\text{с}',
        '\\nu = \\frac{1}{T} = \\frac{1}{0{,}4} = 2{,}5\\ \\text{Гц}',
      ],
      params: { A: 4, T: 0.4, phi: 0, shadow: 1, graph: 1, amp: 1, period: 1, phase: 0, eq: 1, full: 1 },
    },
    {
      chapter: 'главное',
      kind: 'summary',
      caption: 'Запомни, из чего состоит гармоническое колебание.',
      points: [
        'Гармоническое колебание идёт по синусу: $x = A\\sin(\\omega t + \\varphi_0)$.',
        'Амплитуда $A$ — наибольшее смещение. Период $T$ — время одного колебания.',
        'Частота $\\nu = 1/T$, угловая частота $\\omega = 2\\pi/T$.',
        'Начальная фаза $\\varphi_0$ показывает, с какого места колебание началось.',
      ],
      params: { A: 4, T: 2, phi: 0.25, ...ON },
    },
  ],
  quiz: [
    {
      q: 'Увеличили только амплитуду. Что станет с периодом?',
      options: ['Период станет больше', 'Период не изменится', 'Частота станет больше'],
      correct: 1,
      why: 'Период — это время одного оборота точки. Амплитуда равна радиусу окружности и на время оборота не влияет.',
    },
    {
      q: 'Период колебания 0,4 с. Чему равна частота?',
      options: ['0,4 Гц', '2,5 Гц', '4 Гц'],
      correct: 1,
      why: 'Частота — число колебаний за секунду: $\\nu = 1/T = 1/0{,}4 = 2{,}5$ Гц.',
    },
    {
      q: 'Одно колебание начинается из середины, другое из крайнего положения. Размах и период одинаковые. Чем они отличаются?',
      options: ['Амплитудой', 'Начальной фазой', 'Частотой'],
      correct: 1,
      why: 'Начальная фаза $\\varphi_0$ задаёт, с какого места синусоида стартует. Амплитуда и период при этом могут совпадать.',
    },
  ],
  controls: [
    { key: 'A', label: 'Амплитуда $A$', min: 1, max: 5, step: 0.5, unit: 'см', digits: 1 },
    { key: 'T', label: 'Период $T$', min: 0.4, max: 4, step: 0.1, unit: 'с', digits: 1 },
    { key: 'phi', label: 'Начальная фаза $\\varphi_0$', min: 0, max: 2, step: 0.25, unit: 'π', digits: 2 },
  ],
  Scene,
};
