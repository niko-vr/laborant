import { Arrow, C, fadeIn, Graph, num, Stage } from '../../kit';
import { MathText } from '../../math';
import type { Explainer, SceneProps } from '../../types';
import { clamp } from './util';

const TMAX = 4;
const CYCLE = 5.6;
const ROAD_Y = 92;
const CAR_MIN = 58;
const CAR_MAX = 248;

const ON = { graphV: 1, graphX: 1, eq: 1 };

function Car({ x, vLen }: { x: number; vLen: number }) {
  const tip = clamp(x + vLen, 14, 346);
  return (
    <g>
      <g transform={`translate(${x} 0)`}>
        <rect x={-22} y={64} width={44} height={16} rx={6} fill={C.lamp} stroke={C.ink} strokeWidth={2.4} />
        <rect x={-12} y={53} width={24} height={13} rx={4} fill={C.paper} stroke={C.ink} strokeWidth={2.4} />
        <circle cx={-12} cy={84} r={6.5} fill={C.ink} />
        <circle cx={12} cy={84} r={6.5} fill={C.ink} />
      </g>
      {Math.abs(tip - x) > 6 && <Arrow x1={x} y1={40} x2={tip} y2={40} color={C.volt} width={4} />}
      {Math.abs(tip - x) > 6 && <MathText x={x} y={28} anchor="middle" size={14} color={C.volt} tex="v" />}
    </g>
  );
}

function GraphDot({
  x,
  y,
  w,
  h,
  xMax,
  yMin,
  yMax,
  px,
  py,
  color,
}: {
  x: number;
  y: number;
  w: number;
  h: number;
  xMax: number;
  yMin: number;
  yMax: number;
  px: number;
  py: number;
  color: string;
}) {
  const cx = x + (px / xMax) * w;
  const cy = y + h - ((clamp(py, yMin, yMax) - yMin) / (yMax - yMin)) * h;
  return <circle cx={cx} cy={cy} r={5} fill={color} stroke={C.ink} strokeWidth={2} />;
}

function Scene({ params, t, beat }: SceneProps) {
  const { v0, a, graphV, graphX, eq } = params;
  const free = beat === null;
  const showV = free || graphV > 0;
  const showX = free || graphX > 0;
  const showEq = free || eq > 0;
  const op = free ? 1 : fadeIn(t, 0.08);
  const tt = Math.min(free ? t % CYCLE : t, TMAX);

  const xAt = (s: number) => v0 * s + (a * s * s) / 2;
  const vAt = (s: number) => v0 + a * s;
  const samples: number[] = [];
  for (let k = 0; k <= 40; k += 1) samples.push((k / 40) * TMAX);
  const xs = samples.map(xAt);
  const vs = samples.map(vAt);
  const xLo = Math.min(0, ...xs);
  const xHi = Math.max(1, ...xs);
  const vLo = Math.min(0, ...vs);
  const vHi = Math.max(1, ...vs);
  const vAbs = Math.max(1, ...vs.map(Math.abs));
  const xPad = (xHi - xLo) * 0.12;
  const vPad = (vHi - vLo) * 0.12;
  const xMin = xLo - (xLo < 0 ? xPad : 0);
  const xMax = xHi + xPad;
  const vMin = vLo - (vLo < 0 ? vPad : 0);
  const vMax = vHi + vPad;

  const roadX = (x: number) => CAR_MIN + ((x - xLo) / (xHi - xLo)) * (CAR_MAX - CAR_MIN);
  const upto = Math.max(2, Math.round((tt / TMAX) * 40) + 1);
  const trace = (f: (s: number) => number): [number, number][] => {
    const pts: [number, number][] = [];
    for (let k = 0; k < upto; k += 1) {
      const s = Math.min(tt, (k / (upto - 1)) * tt);
      pts.push([s, f(s)]);
    }
    return pts;
  };

  const GY = 168;
  const GH = 96;
  const LX = 36;
  const RX = 206;
  const GW = 112;
  const now = xAt(tt);
  const vNow = vAt(tt);

  return (
    <Stage label="Тележка и графики координаты и скорости">
      <line x1={20} y1={ROAD_Y} x2={340} y2={ROAD_Y} stroke={C.ink2} strokeWidth={2.5} strokeLinecap="round" />
      <line x1={roadX(0)} y1={ROAD_Y - 8} x2={roadX(0)} y2={ROAD_Y + 10} stroke={C.ink} strokeWidth={2.5} strokeLinecap="round" />
      <Car x={roadX(now)} vLen={(vNow / vAbs) * 46} />

      {showEq && showX && (
        <g opacity={op}>
          <MathText x={LX} y={124} size={13} color={C.violet} tex={"x = v_0 t + \\frac{at^2}{2}"} />
        </g>
      )}
      {showEq && showV && (
        <g opacity={op}>
          <MathText x={RX} y={124} size={13} color={C.volt} tex={"v = v_0 + at"} />
        </g>
      )}

      {showX && (
        <g opacity={op}>
          <Graph
            x={LX}
            y={GY}
            w={GW}
            h={GH}
            xMax={TMAX}
            yMin={xMin}
            yMax={xMax}
            xLabel=""
            yLabel=""
            cursor={tt}
            series={[{ points: trace(xAt), color: C.violet }]}
          />
          <GraphDot x={LX} y={GY} w={GW} h={GH} xMax={TMAX} yMin={xMin} yMax={xMax} px={tt} py={now} color={C.violet} />
          <MathText x={LX + 2} y={GY - 4} size={11} color={C.ink2} tex={"x,\\ м"} />
          <MathText x={LX + GW} y={GY + GH + 14} anchor="end" size={11} color={C.ink2} tex={"t,\\ с"} />
        </g>
      )}
      {showV && (
        <g opacity={op}>
          <Graph
            x={RX}
            y={GY}
            w={GW}
            h={GH}
            xMax={TMAX}
            yMin={vMin}
            yMax={vMax}
            xLabel=""
            yLabel=""
            cursor={tt}
            series={[{ points: trace(vAt), color: C.volt }]}
          />
          <GraphDot x={RX} y={GY} w={GW} h={GH} xMax={TMAX} yMin={vMin} yMax={vMax} px={tt} py={vNow} color={C.volt} />
          <MathText x={RX + 2} y={GY - 4} size={11} color={C.ink2} tex={"v,\\ м/с"} />
          <MathText x={RX + GW} y={GY + GH + 14} anchor="end" size={11} color={C.ink2} tex={"t,\\ с"} />
        </g>
      )}

      {free && (
        <>
          <MathText x={14} y={18} size={13} tex={`v = ${num(vNow)}\\ м/с`} />
          <MathText x={346} y={18} size={13} anchor="end" color={C.ink2} tex={`a = ${num(a)}\\ м/с^2`} />
        </>
      )}
    </Stage>
  );
}

export const kinematicGraphs: Explainer = {
  id: 'ix-uniform-accel-graphs',
  grade: 'IX',
  theme: 1,
  title: 'Графическое представление равнопеременного движения',
  also: [
    'Равномерное прямолинейное движение',
    'Неравномерное движение',
    'Равнопеременное движение',
    'Графическое представление равномерного движения',
    'Средняя и мгновенная скорости',
    'Ускорение',
    'Путь и перемещение',
    'Скорость, перемещение, координата и путь при равнопеременном движении',
  ],
  initial: { v0: 0, a: 1.5, ...ON },
  glossary: {
    v: { name: 'скорость тележки в данный момент', unit: 'м/с' },
    v_0: { name: 'начальная скорость — скорость в момент t = 0', unit: 'м/с' },
    a: { name: 'ускорение: на сколько меняется скорость за секунду', unit: 'м/с²' },
    x: { name: 'координата тележки, отсчёт от старта', unit: 'м' },
    x_0: { name: 'начальная координата, здесь старт: ноль', unit: 'м' },
    t: { name: 'время от старта', unit: 'с' },
  },
  beats: [
    {
      chapter: 'явление',
      caption: 'Тележку не разгоняют и не тормозят. За каждую секунду она проезжает одно и то же расстояние.',
      params: { v0: 3, a: 0, graphV: 0, graphX: 0, eq: 0 },
    },
    {
      chapter: 'явление',
      caption: 'Путь — длина траектории, перемещение — стрелка от старта к финишу. По прямой в одну сторону они совпадают.',
      params: { v0: 3, a: 0, graphV: 0, graphX: 0, eq: 0 },
    },
    {
      chapter: 'явление',
      caption: 'Теперь тележку разгоняют. Смотри: за каждую следующую секунду она проезжает всё больше.',
      params: { v0: 0, a: 1.5, graphV: 0, graphX: 0, eq: 0 },
    },
    {
      chapter: 'просто',
      caption: 'Средняя скорость — весь путь делить на всё время. Мгновенная — скорость прямо сейчас, её показывает точка графика.',
      params: { v0: 3, a: 0, graphV: 1, graphX: 0, eq: 0 },
    },
    {
      chapter: 'просто',
      caption: 'График скорости при равномерном движении — горизонтальная линия. Скорость не растёт и не падает.',
      params: { v0: 3, a: 0, graphV: 1, graphX: 0, eq: 0 },
    },
    {
      chapter: 'просто',
      caption: 'При разгоне график скорости — прямая вверх. Путь рисуется параболой: тележка за каждую секунду проходит больше.',
      params: { v0: 0, a: 1.5, graphV: 1, graphX: 1, eq: 0 },
    },
    {
      chapter: 'просто',
      caption: 'Если ускорение против скорости, тележка тормозит. График скорости идёт вниз, а путь растёт всё медленнее.',
      params: { v0: 6, a: -1.5, graphV: 1, graphX: 1, eq: 0 },
    },
    {
      chapter: 'формула',
      kind: 'formula',
      caption: 'Скорость через время: к начальной скорости прибавляем ускорение, умноженное на время.',
      formula: 'v = v_0 + at',
      hl: ['v', 'v_0', 'a', 't'],
      params: { v0: 0, a: 1.5, ...ON },
    },
    {
      chapter: 'формула',
      kind: 'formula',
      caption: 'Координата от старта складывается из двух частей: от начальной скорости и от разгона.',
      formula: 'x = v_0 t + \\frac{at^2}{2}',
      hl: ['x', 'v_0', 'a', 't'],
      params: { v0: 4, a: 1, ...ON },
    },
    {
      chapter: 'пример',
      kind: 'example',
      caption: 'Тележка имела скорость 4 м/с и разгоняется с ускорением 1 м/с². Какая скорость и какой путь за 4 с?',
      given: ['v_0 = 4\\ м/с', 'a = 1\\ м/с^2', 't = 4\\ с', 'x_0 = 0'],
      steps: [
        'v = v_0 + at = 4 + 1 \\cdot 4 = 8\\ м/с',
        'x = v_0 t + \\frac{at^2}{2}',
        'x = 4 \\cdot 4 + \\frac{1 \\cdot 16}{2} = 16 + 8 = 24\\ м',
      ],
      params: { v0: 4, a: 1, ...ON },
    },
    {
      chapter: 'главное',
      kind: 'summary',
      caption: 'Что запомнить про графики разгона и торможения.',
      points: [
        'Горизонтальный график скорости — скорость не меняется, ускорение равно нулю.',
        'Наклон графика скорости — это ускорение. Вверх — разгон, вниз — торможение.',
        'Скорость: $v = v_0 + at$.',
        'Путь от старта, если $x_0 = 0$: $x = v_0 t + \\frac{at^2}{2}$. При ускорении это парабола.',
      ],
      params: { v0: 2, a: 1, ...ON },
    },
  ],
  quiz: [
    {
      q: 'График скорости — горизонтальная прямая. Какое это движение?',
      options: ['Разгон', 'Равномерное: ускорение равно нулю', 'Торможение'],
      correct: 1,
      why: 'Скорость со временем не меняется, значит ускорение равно нулю. За равные промежутки времени тележка проходит равный путь.',
    },
    {
      q: 'На графике скорости прямая идёт вниз и пересекает ноль. Что делает тележка?',
      options: ['Разгоняется всё быстрее', 'Тормозит, останавливается и может поехать назад', 'Едет с постоянной скоростью'],
      correct: 1,
      why: 'Наклон вниз — ускорение против скорости, тележка замедляется. После нуля скорость становится обратной: она едет назад.',
    },
    {
      q: 'У второй тележки ускорение больше, начальная скорость та же. Чем отличается её график скорости?',
      options: ['Прямая круче', 'Прямая горизонтальная', 'Графики совпадают'],
      correct: 0,
      why: 'Ускорение — это наклон графика $v(t)$. Больше ускорение — круче прямая, скорость растёт быстрее.',
    },
  ],
  controls: [
    { key: 'v0', label: 'Начальная скорость v₀', min: 0, max: 6, step: 0.5, unit: 'м/с', digits: 1 },
    { key: 'a', label: 'Ускорение a', min: -2, max: 3, step: 0.5, unit: 'м/с²', digits: 1 },
  ],
  Scene,
};
