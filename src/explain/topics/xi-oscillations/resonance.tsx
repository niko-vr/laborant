import { Arrow, C, Graph, num, Stage } from '../../kit';
import { MathText } from '../../math';
import type { Explainer, SceneProps } from '../../types';
import { flagOn, springPath } from './helpers';

const NU0 = 1;
const A_PX = 9;
const WHEEL = { x: 44, y: 68, r: 14, crank: A_PX };
const PLATE_Y = 68;
const SPRING_X = 150;
const BLOCK_TOP = 125;
const BLOCK_W = 34;
const BLOCK_H = 26;
const GX = 36;
const GY = 214;
const GW = 292;
const GH = 58;
const NU_MAX = 2;
const GAIN_MAX = 4.6;
const STAMPS = [0.3, 0.7, 1, 1.6];
const SWEEP = { from: 0.2, to: 1.9, dur: 4.2 };

const zetaOf = (b: number) => b * 0.04;

function response(nu: number, zeta: number) {
  const r = nu / NU0;
  const d = 2 * zeta * r;
  const den = (1 - r * r) ** 2 + d * d;
  const re = (1 - r * r + d * d) / den;
  const im = (-d * r * r) / den;
  return { gain: Math.hypot(re, im), re, im };
}

const curve = (zeta: number, upTo = NU_MAX): [number, number][] => {
  const pts: [number, number][] = [];
  const n = 100;
  for (let i = 0; i <= n; i += 1) {
    const nu = 0.02 + (i / n) * (upTo - 0.02);
    pts.push([nu, response(nu, zeta).gain]);
  }
  return pts;
};

const gx = (nu: number) => GX + (nu / NU_MAX) * GW;
const gy = (gain: number) => GY + GH - (gain / GAIN_MAX) * GH;

function Scene({ params, t, beat }: SceneProps) {
  const free = beat === null;
  const { b, arrow, graph, marks, curve: curveOn, sweep, compare, tag } = params;
  const zeta = zetaOf(b);
  const arrowA = flagOn(arrow, free, t);
  const graphA = flagOn(graph, free, t);
  const tagA = flagOn(tag, free, t);

  const sweeping = !free && sweep > 0;
  const nu = sweeping ? SWEEP.from + ((SWEEP.to - SWEEP.from) * Math.min(t, SWEEP.dur)) / SWEEP.dur : params.nu;
  const phase = sweeping
    ? 2 * Math.PI * (SWEEP.from * t + ((SWEEP.to - SWEEP.from) * t * t) / (2 * SWEEP.dur))
    : 2 * Math.PI * nu * t;

  const { gain, re, im } = response(nu, zeta);
  const s = A_PX * Math.cos(phase);
  const x = A_PX * (re * Math.cos(phase) - im * Math.sin(phase));
  const plateY = PLATE_Y + s;
  const blockTop = BLOCK_TOP + x;
  const pinX = WHEEL.x + WHEEL.crank * Math.sin(phase);
  const pinY = WHEEL.y + WHEEL.crank * Math.cos(phase);

  const showCurve = free || curveOn > 0;
  const solid = sweeping ? curve(zeta, nu) : showCurve ? curve(zeta) : [];
  const ghost = compare > 0 ? curve(zetaOf(5)) : [];
  const nMarks = Math.max(0, Math.min(STAMPS.length, Math.round(marks)));
  const arrowLen = Math.max(8, Math.min(52, gain * A_PX));

  return (
    <Stage label="Вынужденные колебания и резонанс">
      <circle cx={WHEEL.x} cy={WHEEL.y} r={WHEEL.r} fill={C.table} stroke={C.ink2} strokeWidth={2.5} />
      <circle cx={WHEEL.x} cy={WHEEL.y} r={2.5} fill={C.ink2} />
      <line x1={pinX} y1={pinY} x2={118} y2={plateY} stroke={C.ink2} strokeWidth={2.5} strokeLinecap="round" />
      <circle cx={pinX} cy={pinY} r={4} fill={C.spark} stroke={C.ink} strokeWidth={1.5} />
      <line x1={118} y1={plateY} x2={SPRING_X + 32} y2={plateY} stroke={C.ink} strokeWidth={4} strokeLinecap="round" />
      <MathText x={WHEEL.x} y={WHEEL.y + 32} anchor="middle" size={13} color={C.spark} tex={"\\nu"} />

      <line x1={SPRING_X - 30} x2={SPRING_X + 30} y1={BLOCK_TOP + BLOCK_H / 2} y2={BLOCK_TOP + BLOCK_H / 2} stroke={C.line} strokeWidth={2} strokeDasharray="4 5" />
      <path d={springPath(SPRING_X, plateY, SPRING_X, blockTop, 8, 9)} fill="none" stroke={C.ink2} strokeWidth={2.5} strokeLinejoin="round" strokeLinecap="round" />
      <rect x={SPRING_X - BLOCK_W / 2} y={blockTop} width={BLOCK_W} height={BLOCK_H} rx={5} fill={C.lamp} stroke={C.ink} strokeWidth={2.5} />
      <MathText x={SPRING_X} y={blockTop + BLOCK_H / 2 + 4} anchor="middle" size={13} tex="m" />

      {arrowA > 0 && (
        <g opacity={arrowA}>
          <Arrow x1={SPRING_X + 48} y1={BLOCK_TOP + BLOCK_H / 2} x2={SPRING_X + 48} y2={BLOCK_TOP + BLOCK_H / 2 - arrowLen} color={C.violet} width={2.5} />
          <MathText x={SPRING_X + 58} y={BLOCK_TOP + BLOCK_H / 2 - arrowLen + 4} size={13} color={C.violet} tex="A" />
        </g>
      )}

      {tagA > 0 && !(graph > 0) && (
        <g opacity={tagA}>
          <text x={210} y={168} fill={C.spark} fontSize={13} fontWeight={800} style={{ fontFamily: 'Nunito, system-ui' }}>
            резонанс
          </text>
        </g>
      )}

      {graphA > 0 && (
        <g opacity={graphA}>
          <Graph
            x={GX}
            y={GY}
            w={GW}
            h={GH}
            xMax={NU_MAX}
            yMin={0}
            yMax={GAIN_MAX}
            xLabel=""
            yLabel=""
            series={[
              { points: ghost, color: C.muted, dashed: true },
              { points: solid, color: C.volt },
            ]}
          />
          <MathText x={GX + 2} y={GY - 2} size={12} color={C.ink2} tex="A" />
          <MathText x={GX + GW - 2} y={GY + GH + 14} anchor="end" size={12} color={C.ink2} tex={"\\nu"} />
          <line x1={gx(NU0)} x2={gx(NU0)} y1={GY} y2={GY + GH} stroke={C.ok} strokeWidth={2} strokeDasharray="3 4" />
          <MathText x={gx(NU0)} y={GY + GH + 14} anchor="middle" size={12} color={C.ok} tex={"\\nu_0"} />
          {!showCurve &&
            STAMPS.slice(0, nMarks).map((v, i) => (
              <circle key={v} cx={gx(v)} cy={gy(response(v, zeta).gain)} r={i === nMarks - 1 ? 5.5 : 4} fill={i === nMarks - 1 ? C.spark : C.volt} stroke={C.ink} strokeWidth={1.5} />
            ))}
          {(showCurve || sweeping) && <circle cx={gx(Math.min(nu, NU_MAX))} cy={gy(gain)} r={5.5} fill={C.spark} stroke={C.ink} strokeWidth={1.5} />}
          {tagA > 0 && (
            <text x={GX + 28} y={GY - 2} fill={C.spark} fontSize={12} fontWeight={800} style={{ fontFamily: 'Nunito, system-ui' }}>
              резонанс
            </text>
          )}
        </g>
      )}

      {free && (
        <>
          <MathText x={200} y={24} size={14} color={C.spark} tex={`\\nu = ${num(nu, 2)}\\ \\text{Гц}`} />
          <MathText x={200} y={44} size={14} color={C.ink} tex={`A = ${num(gain, 1)}\\ \\text{см}`} />
        </>
      )}
    </Stage>
  );
}

const ON = { arrow: 1, graph: 1, marks: 0, curve: 1, sweep: 0, compare: 0, tag: 1 };

export const resonance: Explainer = {
  id: 'xi-resonance',
  grade: 'XI',
  theme: 1,
  title: 'Резонанс',
  initial: { nu: 1, b: 4, ...ON },
  glossary: {
    ν: { name: 'частота вынуждающей силы', unit: 'Гц' },
    ν_0: { name: 'собственная частота — с какой частотой система качается сама', unit: 'Гц' },
    A: { name: 'амплитуда вынужденных колебаний', unit: 'м' },
    k: { name: 'жёсткость пружины', unit: 'Н/м' },
    m: { name: 'масса груза', unit: 'кг' },
    T_0: { name: 'собственный период', unit: 'с' },
    ω_0: { name: 'собственная угловая частота', unit: 'рад/с' },
  },
  beats: [
    {
      chapter: 'явление',
      caption: 'Крутим ручку медленно. Груз почти повторяет движение опоры, размах маленький.',
      params: { nu: 0.3, b: 5, arrow: 0, graph: 0, marks: 0, curve: 0, sweep: 0, compare: 0, tag: 0 },
    },
    {
      chapter: 'явление',
      caption: 'Крутим чаще — размах груза заметно вырос. Ручка всё время подталкивает груз.',
      params: { nu: 0.7, b: 5, arrow: 1, graph: 0, marks: 0, curve: 0, sweep: 0, compare: 0, tag: 0 },
    },
    {
      chapter: 'просто',
      caption: 'Частота ручки совпала с собственной частотой груза. Каждый толчок попадает в такт, как если вовремя подталкивать качели. Размах самый большой — это резонанс.',
      params: { nu: 1, b: 5, arrow: 1, graph: 0, marks: 0, curve: 0, sweep: 0, compare: 0, tag: 1 },
    },
    {
      chapter: 'просто',
      caption: 'От медленных толчков к быстрым размах сначала растёт, на собственной частоте достигает пика и снова падает.',
      params: { nu: 1, b: 5, arrow: 1, graph: 1, marks: 0, curve: 0, sweep: 1, compare: 0, tag: 1 },
      ms: 7000,
    },
    {
      chapter: 'просто',
      caption: 'Трение отбирает энергию. Чем его меньше, тем выше и острее пик. Пунктир — то же качание, но с большим трением.',
      params: { nu: 1, b: 3, arrow: 1, graph: 1, marks: 0, curve: 1, sweep: 0, compare: 1, tag: 1 },
    },
    {
      chapter: 'формула',
      kind: 'formula',
      caption: 'Резонанс наступает, когда частота толчков равна собственной частоте системы.',
      formula: '\\nu = \\nu_0',
      hl: ['ν', 'ν_0'],
      params: { nu: 1, b: 4, arrow: 1, graph: 1, marks: 0, curve: 1, sweep: 0, compare: 0, tag: 1 },
    },
    {
      chapter: 'формула',
      kind: 'formula',
      caption: 'У груза на пружине собственную частоту задают жёсткость и масса. Тяжелее груз — частота меньше.',
      formula: '\\nu_0 = \\frac{1}{2\\pi}\\sqrt{\\frac{k}{m}}',
      hl: ['ν_0', 'k', 'm'],
      params: { nu: 1, b: 4, arrow: 1, graph: 1, marks: 0, curve: 1, sweep: 0, compare: 0, tag: 1 },
    },
    {
      chapter: 'пример',
      kind: 'example',
      caption: 'Пружинный маятник: масса 1 кг, жёсткость 40 Н/м. При какой частоте толчков будет резонанс?',
      given: ['m = 1\\ \\text{кг}', 'k = 40\\ \\text{Н/м}'],
      steps: [
        'T_0 = 2\\pi\\sqrt{\\frac{m}{k}} = 2\\pi\\sqrt{\\frac{1}{40}} = 2\\pi\\sqrt{0{,}025}',
        '\\sqrt{0{,}025} \\approx 0{,}158',
        'T_0 = 2\\pi \\cdot 0{,}158 \\approx 0{,}99\\ \\text{с}',
        '\\nu_0 = \\frac{1}{T_0} \\approx \\frac{1}{0{,}99} \\approx 1{,}0\\ \\text{Гц}',
        '\\nu = \\nu_0 \\approx 1{,}0\\ \\text{Гц}',
      ],
      params: { nu: 1, b: 4, arrow: 1, graph: 1, marks: 0, curve: 1, sweep: 0, compare: 0, tag: 1 },
    },
    {
      chapter: 'главное',
      kind: 'summary',
      caption: 'Запомни, когда размах становится самым большим.',
      points: [
        'Вынужденные колебания поддерживает внешняя сила — здесь это вращение ручки.',
        'Резонанс при $\\nu = \\nu_0$: толчки в такт, амплитуда $A$ максимальна.',
        'Чем меньше трение, тем выше и острее пик.',
        'Для пружины $\\nu_0 = \\frac{1}{2\\pi}\\sqrt{k/m}$.',
      ],
      params: { nu: 1, b: 4, ...ON },
    },
  ],
  quiz: [
    {
      q: 'Когда размах груза самый большой?',
      options: ['Когда ручку крутят как можно быстрее', 'Когда частота толчков равна собственной', 'Когда трение самое большое'],
      correct: 1,
      why: 'Это резонанс: $\\nu = \\nu_0$. Толчки попадают в такт собственным колебаниям, и каждый добавляет энергию.',
    },
    {
      q: 'Трение уменьшили. Что станет с пиком на резонансной кривой?',
      options: ['Станет ниже', 'Станет выше и острее', 'Сдвинется далеко вправо'],
      correct: 1,
      why: 'Трение отбирает энергию. Чем его меньше, тем дольше размах нарастает и тем выше пик на собственной частоте.',
    },
    {
      q: 'Масса груза 1 кг, жёсткость пружины 40 Н/м. При какой частоте толчков резонанс?',
      options: ['Около 1 Гц', 'Около 40 Гц', 'Около 0,1 Гц'],
      correct: 0,
      why: '$\\nu_0 = \\frac{1}{2\\pi}\\sqrt{k/m} \\approx 1$ Гц. Резонанс, когда частота силы совпадает с собственной.',
    },
  ],
  controls: [
    { key: 'nu', label: 'Частота вынуждающей силы $\\nu$', min: 0.1, max: 2, step: 0.05, unit: 'Гц', digits: 2 },
    { key: 'b', label: 'Трение', min: 3, max: 10, step: 1, unit: 'усл. ед.', digits: 0 },
  ],
  Scene,
};
