import { Arrow, C, Graph, num, Stage } from '../../kit';
import { MathText } from '../../math';
import type { Explainer, SceneProps } from '../../types';
import { flagOn, trace } from './helpers';

const CX = 180;
const CY = 96;
const R = 40;
const POLE_W = 36;
const AREA = 0.05;
const GX = 40;
const GY = 198;
const GW = 286;
const GH = 64;
const WINDOW = 5;
const E_REF = 0.5 * AREA * 2 * Math.PI * 1 * 1000;
const FIELD_Y = [58, 76, 94, 112, 130];

function Mark({ x, y, out, opacity }: { x: number; y: number; out: boolean; opacity: number }) {
  return (
    <g opacity={opacity}>
      <circle cx={x} cy={y} r={8} fill={C.paper} stroke={C.ink} strokeWidth={2} />
      {out ? (
        <circle cx={x} cy={y} r={2.6} fill={C.ink} />
      ) : (
        <g stroke={C.ink} strokeWidth={2} strokeLinecap="round">
          <line x1={x - 3.6} y1={y - 3.6} x2={x + 3.6} y2={y + 3.6} />
          <line x1={x - 3.6} y1={y + 3.6} x2={x + 3.6} y2={y - 3.6} />
        </g>
      )}
    </g>
  );
}

function Scene({ params, t, beat }: SceneProps) {
  const { B, nu, vel, graph, eq, period, full } = params;
  const free = beat === null;
  const velA = flagOn(vel, free, t);
  const graphA = flagOn(graph, free, t);
  const eqA = flagOn(eq, free, t);
  const periodA = flagOn(period, free, t);

  const Tper = 1 / nu;
  const omega = 2 * Math.PI * nu;
  const Em = B * AREA * omega * 1000;
  const a = omega * t;
  const sin = Math.sin(a);
  const cos = Math.cos(a);

  const p1 = { x: CX - R * sin, y: CY - R * cos };
  const p2 = { x: CX + R * sin, y: CY + R * cos };
  const nLen = 26;
  const nx = CX + nLen * cos;
  const ny = CY - nLen * sin;
  const vLen = 22;

  const prefill = free || full > 0;
  const series = trace((s) => (Em * Math.sin(omega * s)) / E_REF, t, WINDOW, prefill);
  const t0 = prefill ? t - WINDOW : Math.max(0, t - WINDOW);
  const gxOf = (s: number) => GX + ((s - t0) / WINDOW) * GW;
  const gyOf = (e: number) => GY + GH / 2 - (e / E_REF / 1.08) * (GH / 2);
  const nowX = gxOf(t);
  const nowY = gyOf(Em * sin);

  const firstCrest = (Math.ceil((t0 + 0.25) / Tper - 0.25) + 0.25) * Tper;
  const bracketOk = firstCrest + Tper <= t + 0.05 && gxOf(firstCrest) >= GX && gxOf(firstCrest + Tper) <= GX + GW;
  const brY = GY + GH + 8;

  const nRad = 60;
  const nLabX = CX + nRad * cos + 14 * sin;
  const nLabY = CY - nRad * sin + 14 * cos;

  return (
    <Stage label="Рамка вращается в магнитном поле, ЭДС меняется по синусоиде">
      <rect x={14} y={46} width={POLE_W} height={100} rx={6} fill={C.table} stroke={C.ink} strokeWidth={2.5} />
      <rect x={360 - 14 - POLE_W} y={46} width={POLE_W} height={100} rx={6} fill={C.table} stroke={C.ink} strokeWidth={2.5} />
      <text x={14 + POLE_W / 2} y={100} textAnchor="middle" fill={C.spark} fontSize={18} fontWeight={800} style={{ fontFamily: 'Nunito, system-ui' }}>
        N
      </text>
      <text x={360 - 14 - POLE_W / 2} y={100} textAnchor="middle" fill={C.volt} fontSize={18} fontWeight={800} style={{ fontFamily: 'Nunito, system-ui' }}>
        S
      </text>
      {FIELD_Y.map((y) => (
        <Arrow key={y} x1={14 + POLE_W + 6} y1={y} x2={360 - 14 - POLE_W - 6} y2={y} color={C.violet} width={2} />
      ))}
      <MathText x={14 + POLE_W + 8} y={40} size={14} color={C.violet} tex="B" />

      <circle cx={CX} cy={CY} r={R} fill="none" stroke={C.line} strokeWidth={1.5} strokeDasharray="3 5" />
      <line x1={p1.x} y1={p1.y} x2={p2.x} y2={p2.y} stroke={C.ink} strokeWidth={5} strokeLinecap="round" />
      <circle cx={CX} cy={CY} r={3.5} fill={C.ink} />
      <Arrow x1={CX} y1={CY} x2={nx} y2={ny} color={C.ok} width={2.5} />
      <MathText x={nLabX} y={nLabY} anchor="middle" size={13} color={C.ok} tex="n" />

      {velA > 0 && (
        <g opacity={velA}>
          <Arrow x1={p1.x} y1={p1.y} x2={p1.x - vLen * cos} y2={p1.y + vLen * sin} color={C.spark} width={2.5} />
          <Arrow x1={p2.x} y1={p2.y} x2={p2.x + vLen * cos} y2={p2.y - vLen * sin} color={C.spark} width={2.5} />
          <Mark x={p1.x} y={p1.y} out={sin >= 0} opacity={Math.min(1, Math.abs(sin) * 3)} />
          <Mark x={p2.x} y={p2.y} out={sin < 0} opacity={Math.min(1, Math.abs(sin) * 3)} />
        </g>
      )}

      {eqA > 0 && (
        <g opacity={eqA}>
          <MathText x={214} y={18} size={14} tex={"e = e_m\\sin(\\omega t)"} />
        </g>
      )}

      {graphA > 0 && (
        <g opacity={graphA}>
          <Graph x={GX} y={GY} w={GW} h={GH} xMax={WINDOW} yMin={-1.08} yMax={1.08} xLabel="" yLabel="" series={[{ points: series, color: C.spark }]} />
          <MathText x={GX + 2} y={GY - 2} size={12} color={C.spark} tex="e" />
          <MathText x={GX + GW - 2} y={GY + GH / 2 + 14} anchor="end" size={12} color={C.ink2} tex="t" />
          <circle cx={nowX} cy={nowY} r={5} fill={C.spark} stroke={C.ink} strokeWidth={1.5} />
        </g>
      )}

      {periodA > 0 && graphA > 0 && bracketOk && (
        <g opacity={periodA}>
          <line x1={gxOf(firstCrest)} x2={gxOf(firstCrest + Tper)} y1={brY} y2={brY} stroke={C.ok} strokeWidth={2.5} strokeLinecap="round" />
          <line x1={gxOf(firstCrest)} x2={gxOf(firstCrest)} y1={brY - 5} y2={brY + 5} stroke={C.ok} strokeWidth={2.5} />
          <line x1={gxOf(firstCrest + Tper)} x2={gxOf(firstCrest + Tper)} y1={brY - 5} y2={brY + 5} stroke={C.ok} strokeWidth={2.5} />
          <MathText x={(gxOf(firstCrest) + gxOf(firstCrest + Tper)) / 2} y={brY + 16} anchor="middle" size={13} color={C.ok} tex="T" />
        </g>
      )}

      {free && (
        <>
          <MathText x={120} y={176} size={13} color={C.spark} tex={`e_m = ${num(Em, 0)}\\ \\text{мВ}`} />
          <MathText x={240} y={176} size={13} color={C.ink2} tex={`\\nu = ${num(nu, 2)}\\ \\text{Гц}`} />
        </>
      )}
    </Stage>
  );
}

const ON = { vel: 1, graph: 1, eq: 1, period: 1, full: 1 };

export const alternating: Explainer = {
  id: 'xi-alternating',
  grade: 'XI',
  theme: 2,
  title: 'Переменный электрический ток',
  initial: { B: 0.4, nu: 0.5, ...ON },
  glossary: {
    e: { name: 'мгновенная ЭДС в рамке', unit: 'В' },
    e_m: { name: 'амплитуда ЭДС', unit: 'В' },
    B: { name: 'индукция магнитного поля', unit: 'Тл' },
    S: { name: 'площадь рамки', unit: 'м²' },
    ω: { name: 'угловая скорость вращения рамки', unit: 'рад/с' },
    ν: { name: 'частота вращения рамки', unit: 'Гц' },
    T: { name: 'период переменной ЭДС — время одного оборота', unit: 'с' },
  },
  beats: [
    {
      chapter: 'явление',
      caption: 'Рамка вращается в однородном магнитном поле между полюсами. Зелёная стрелка — перпендикуляр к рамке.',
      params: { B: 0.4, nu: 0.45, vel: 0, graph: 0, eq: 0, period: 0, full: 0 },
    },
    {
      chapter: 'явление',
      caption: 'Стороны рамки секут линии поля — в рамке появляется ЭДС. Точка и крестик показывают направление тока.',
      params: { B: 0.4, nu: 0.45, vel: 1, graph: 0, eq: 0, period: 0, full: 0 },
    },
    {
      chapter: 'просто',
      caption: 'ЭДС всё время меняется и рисует синусоиду. Такой ток называют переменным: он течёт то туда, то обратно.',
      params: { B: 0.4, nu: 0.5, vel: 1, graph: 1, eq: 0, period: 0, full: 0 },
    },
    {
      chapter: 'просто',
      caption: 'Рамка вертикальна, нормаль вдоль поля — поток самый большой, но в этот миг не меняется, и ЭДС равна нулю.',
      params: { B: 0.4, nu: 0.35, vel: 1, graph: 1, eq: 0, period: 0, full: 1 },
    },
    {
      chapter: 'просто',
      caption: 'Рамка горизонтальна — стороны быстрее всего секут линии, ЭДС наибольшая. Один оборот рамки — один период.',
      params: { B: 0.4, nu: 0.5, vel: 1, graph: 1, eq: 0, period: 1, full: 1 },
    },
    {
      chapter: 'формула',
      kind: 'formula',
      caption: 'Мгновенная ЭДС идёт по синусу. Наибольшее значение за период — амплитуда.',
      formula: 'e = e_m\\sin(\\omega t)',
      hl: ['e', 'e_m', 'ω'],
      params: { B: 0.4, nu: 0.5, vel: 1, graph: 1, eq: 1, period: 1, full: 1 },
    },
    {
      chapter: 'формула',
      kind: 'formula',
      caption: 'Амплитуда тем больше, чем сильнее поле, больше площадь рамки и быстрее вращение.',
      formula: 'e_m = BS\\omega',
      hl: ['e_m', 'B', 'S', 'ω'],
      params: { B: 0.5, nu: 0.8, vel: 1, graph: 1, eq: 1, period: 1, full: 1 },
    },
    {
      chapter: 'формула',
      kind: 'formula',
      caption: 'Угловая скорость связана с частотой вращения. Частота вдвое больше — амплитуда ЭДС тоже вдвое больше.',
      formula: '\\omega = 2\\pi\\nu',
      hl: ['ω', 'ν'],
      params: { B: 0.4, nu: 0.5, vel: 1, graph: 1, eq: 1, period: 1, full: 1 },
    },
    {
      chapter: 'пример',
      kind: 'example',
      caption: 'На рисунке рамка крутится медленно, чтобы синус был виден. В задаче она делает 50 оборотов в секунду. Найдём амплитуду ЭДС.',
      given: ['B = 0{,}4\\ \\text{Тл}', 'S = 0{,}05\\ \\text{м}^2', '\\nu = 50\\ \\text{Гц}'],
      steps: [
        '\\omega = 2\\pi\\nu = 2\\pi \\cdot 50 = 100\\pi\\ \\text{рад/с}',
        'e_m = BS\\omega',
        'e_m = 0{,}4 \\cdot 0{,}05 \\cdot 100\\pi = 2\\pi \\approx 6{,}28\\ \\text{В}',
      ],
      params: { B: 0.4, nu: 0.5, vel: 1, graph: 1, eq: 1, period: 1, full: 1 },
    },
    {
      chapter: 'главное',
      kind: 'summary',
      caption: 'Запомни, откуда берётся переменный ток в рамке.',
      points: [
        'Рамка, вращаясь в магнитном поле, даёт ЭДС, которая меняется по синусу.',
        'Мгновенное значение $e = e_m\\sin(\\omega t)$, амплитуда $e_m = BS\\omega$.',
        'ЭДС равна нулю, когда поток не меняется, и максимальна, когда стороны быстрее всего секут поле.',
        'Один оборот — один период. Быстрее вращение или сильнее поле — больше амплитуда.',
      ],
      params: { B: 0.4, nu: 0.5, ...ON },
    },
  ],
  quiz: [
    {
      q: 'Рамку стали вращать вдвое чаще, поле и площадь те же. Что станет с амплитудой ЭДС?',
      options: ['Не изменится', 'Станет вдвое больше', 'Станет вдвое меньше'],
      correct: 1,
      why: '$e_m = BS\\omega$, а $\\omega = 2\\pi\\nu$. Частота вдвое больше — угловая скорость и амплитуда ЭДС тоже вдвое больше.',
    },
    {
      q: 'В какой момент ЭДС в рамке равна нулю?',
      options: ['Когда нормаль к рамке смотрит вдоль поля', 'Когда рамка горизонтальна и быстрее всего сечёт линии', 'Только если выключить магнит'],
      correct: 0,
      why: 'В этот миг магнитный поток максимален, но не меняется. ЭДС появляется, только когда поток меняется.',
    },
    {
      q: 'От чего амплитуда ЭДС рамки не зависит?',
      options: ['От индукции поля', 'От площади рамки', 'От того, как долго рамка уже крутится'],
      correct: 2,
      why: '$e_m = BS\\omega$ зависит от поля, площади и частоты вращения. Время, которое рамка уже провела в движении, амплитуду не меняет.',
    },
  ],
  controls: [
    { key: 'B', label: 'Индукция поля $B$', min: 0.2, max: 0.5, step: 0.05, unit: 'Тл', digits: 2 },
    { key: 'nu', label: 'Частота вращения $\\nu$', min: 0.3, max: 1, step: 0.05, unit: 'Гц', digits: 2 },
  ],
  Scene,
};
