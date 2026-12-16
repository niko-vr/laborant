import { Arrow, C, fadeIn, Graph, num, Stage } from '../../kit';
import { MathText } from '../../math';
import type { Explainer, SceneProps } from '../../types';
import { clamp, easeOut, svgPoint } from './util';

const WALL_X = 28;
const NAT_X = 132;
const PX_CM = 8.6;
const SPRING_Y = 78;
const FLOOR_Y = 96;
const BLOCK_W = 34;
const F_PX = 4.2;
const DL_MAX = 10;
const F_MAX = 20;
const REF_K = 100;

const ON = { force: 1, ruler: 1, graph: 1, compare: 1, eq: 1 };

function springPath(x1: number, x2: number) {
  const coils = 8;
  const a = x1 + 8;
  const z = Math.max(x2 - 8, a + 4);
  let d = `M${x1} ${SPRING_Y} L${a} ${SPRING_Y}`;
  for (let i = 1; i < coils * 2; i += 1) {
    const x = a + ((z - a) * i) / (coils * 2);
    d += ` L${x.toFixed(1)} ${SPRING_Y + (i % 2 ? -12 : 12)}`;
  }
  return `${d} L${z} ${SPRING_Y} L${x2} ${SPRING_Y}`;
}

function Scene({ params, t, beat, setParam }: SceneProps) {
  const { k, dl, force, ruler, graph, compare, eq } = params;
  const free = beat === null;
  const showForce = free || force > 0;
  const showRuler = free || ruler > 0;
  const showGraph = free || graph > 0;
  const showCompare = (free || compare > 0) && k !== REF_K;
  const showEq = free || eq > 0;
  const op = free ? 1 : fadeIn(t, 0.08);

  const now = free ? dl : dl * easeOut((t - 0.15) / 1.5);
  const fN = (k * now) / 100;
  const blockX = NAT_X + now * PX_CM;
  const mid = blockX + BLOCK_W / 2;
  const fLen = F_PX * fN;

  const lineEnd = (kk: number): [number, number][] => [
    [0, 0],
    [DL_MAX, (kk * DL_MAX) / 100],
  ];
  const series: { points: [number, number][]; color?: string; dashed?: boolean }[] = [];
  if (showCompare) series.push({ points: lineEnd(REF_K), color: C.muted, dashed: true });
  if (showGraph) series.push({ points: lineEnd(k), color: C.volt, dashed: true });
  series.push({ points: [[0, 0], [now, fN]], color: C.spark });

  const GX = 46;
  const GY = 176;
  const GW = 250;
  const GH = 86;
  const gx = GX + (now / DL_MAX) * GW;
  const gy = GY + GH - (fN / F_MAX) * GH;
  const yOf = (ff: number) => GY + GH - (ff / F_MAX) * GH;

  const drag = (e: React.PointerEvent<SVGRectElement>) => {
    if (e.buttons === 0 && e.type !== 'pointerdown') return;
    const p = svgPoint(e);
    setParam('dl', clamp(Math.round((p.x - BLOCK_W / 2 - NAT_X) / PX_CM / 0.5) * 0.5, 0, DL_MAX));
  };

  return (
    <Stage label="Растянутая пружина и график силы упругости">
      <line x1={WALL_X} y1={SPRING_Y - 34} x2={WALL_X} y2={FLOOR_Y} stroke={C.ink} strokeWidth={4} strokeLinecap="round" />
      {[0, 1, 2, 3].map((i) => (
        <line key={i} x1={WALL_X} y1={SPRING_Y - 30 + i * 14} x2={WALL_X - 8} y2={SPRING_Y - 20 + i * 14} stroke={C.ink2} strokeWidth={2} strokeLinecap="round" />
      ))}
      <line x1={WALL_X} y1={FLOOR_Y} x2={348} y2={FLOOR_Y} stroke={C.ink2} strokeWidth={2.5} strokeLinecap="round" />

      <line x1={NAT_X} y1={48} x2={NAT_X} y2={118} stroke={C.muted} strokeWidth={1.6} strokeDasharray="4 4" />
      {showRuler && (
        <g opacity={op}>
          <line x1={NAT_X} y1={112} x2={NAT_X + DL_MAX * PX_CM} y2={112} stroke={C.line} strokeWidth={2} />
          {Array.from({ length: DL_MAX + 1 }, (_, i) => (
            <line key={i} x1={NAT_X + i * PX_CM} y1={109} x2={NAT_X + i * PX_CM} y2={115} stroke={C.muted} strokeWidth={1.5} />
          ))}
          {now > 0.2 && (
            <>
              <line x1={NAT_X} y1={112} x2={blockX} y2={112} stroke={C.violet} strokeWidth={4} strokeLinecap="round" />
              <MathText x={(NAT_X + blockX) / 2} y={130} anchor="middle" color={C.violet} size={13} tex={"\\Delta l"} />
            </>
          )}
        </g>
      )}

      <path d={springPath(WALL_X, blockX)} fill="none" stroke={C.ink2} strokeWidth={3} strokeLinejoin="round" strokeLinecap="round" />
      <rect x={blockX} y={FLOOR_Y - 30} width={BLOCK_W} height={30} rx={5} fill={C.lamp} stroke={C.ink} strokeWidth={2.6} />

      {showForce && fN > 0.25 && (
        <g opacity={op}>
          <Arrow x1={mid} y1={46} x2={mid - fLen} y2={46} color={C.spark} width={4.5} />
          <MathText x={Math.max(mid - fLen - 6, 36)} y={42} anchor="end" color={C.spark} size={14} tex="F_{упр}" />
        </g>
      )}

      {showEq && !free && (
        <MathText x={348} y={22} anchor="end" size={14} tex={"F_{упр} = k\\Delta l"} />
      )}
      {free && (
        <MathText x={348} y={22} anchor="end" size={13} color={C.ink2} tex={`${num(k, 0)}\\ \\text{Н/м} \\cdot ${num(now / 100, 2)}\\ \\text{м} = ${num(fN)}\\ \\text{Н}`} />
      )}

      {showGraph && (
        <g opacity={op}>
          <Graph x={GX} y={GY} w={GW} h={GH} xMax={DL_MAX} yMin={0} yMax={F_MAX} xLabel="" yLabel="" series={series} />
          <line x1={gx} y1={gy} x2={gx} y2={GY + GH} stroke={C.muted} strokeWidth={1.5} strokeDasharray="3 4" />
          <line x1={GX} y1={gy} x2={gx} y2={gy} stroke={C.muted} strokeWidth={1.5} strokeDasharray="3 4" />
          <circle cx={gx} cy={gy} r={5.5} fill={C.spark} stroke={C.ink} strokeWidth={2} />
          <MathText x={GX + 4} y={GY - 4} size={11} color={C.ink2} tex={"F,\\ Н"} />
          <MathText x={GX + GW} y={GY + GH + 14} anchor="end" size={11} color={C.ink2} tex={"\\Delta l,\\ см"} />
          {showCompare && (
            <>
              <MathText
                x={GX + GW - 30}
                y={(yOf(Math.min(F_MAX, (k * DL_MAX) / 100)) + yOf((REF_K * DL_MAX) / 100)) / 2}
                anchor="end"
                size={12}
                color={C.volt}
                tex={num(k, 0)}
              />
              <MathText x={GX + GW - 6} y={yOf((REF_K * DL_MAX) / 100) + 16} anchor="end" size={12} color={C.ink2} tex={`${REF_K}`} />
            </>
          )}
        </g>
      )}

      {free && (
        <rect
          x={blockX - 4}
          y={FLOOR_Y - 40}
          width={BLOCK_W + 8}
          height={48}
          fill="transparent"
          style={{ cursor: 'ew-resize', touchAction: 'none' }}
          onPointerDown={(e) => {
            e.currentTarget.setPointerCapture(e.pointerId);
            drag(e);
          }}
          onPointerMove={drag}
        />
      )}
    </Stage>
  );
}

export const hooke: Explainer = {
  id: 'ix-hooke-law',
  grade: 'IX',
  theme: 2,
  title: 'Закон Гука',
  also: ['Деформация тел', 'Сила упругости'],
  initial: { k: 100, dl: 5, ...ON },
  glossary: {
    F_упр: { name: 'сила упругости — пружина тянет к начальной длине', unit: 'Н' },
    k: { name: 'жёсткость пружины: какая сила нужна на каждый метр удлинения', unit: 'Н/м' },
    l: { name: 'в записи Δl — на сколько выросла длина пружины', unit: 'м' },
    Δ: { name: 'знак изменения: Δl читается «дельта эль», это удлинение' },
  },
  beats: [
    {
      chapter: 'явление',
      caption: 'Пружину растянули: форма изменилась, это деформация. Она тянет брусок назад — сила упругости.',
      params: { k: 100, dl: 4, force: 1, ruler: 0, graph: 0, compare: 0, eq: 0 },
    },
    {
      chapter: 'явление',
      caption: 'Растянем сильнее. Стрелка стала длиннее: пружина тянет заметно сильнее.',
      params: { k: 100, dl: 8, force: 1, ruler: 0, graph: 0, compare: 0, eq: 0 },
    },
    {
      chapter: 'просто',
      caption: 'Удлинение — на сколько пружина стала длиннее своей обычной длины. На линейке это фиолетовый отрезок.',
      params: { k: 100, dl: 6, force: 1, ruler: 1, graph: 0, compare: 0, eq: 0 },
    },
    {
      chapter: 'просто',
      caption: 'На графике сила и удлинение лежат на прямой из нуля. Вдвое больше растянули — вдвое сильнее тянет.',
      params: { k: 100, dl: 8, force: 1, ruler: 1, graph: 1, compare: 0, eq: 0 },
    },
    {
      chapter: 'просто',
      caption: 'Жёсткая пружина при том же растяжении тянет сильнее. Её прямая круче: наклон и есть жёсткость.',
      params: { k: 200, dl: 5, force: 1, ruler: 1, graph: 1, compare: 1, eq: 0 },
    },
    {
      chapter: 'формула',
      kind: 'formula',
      caption: 'Сила упругости прямо пропорциональна удлинению. Коэффициент в этой пропорции — жёсткость пружины.',
      formula: 'F_{упр} = k\\Delta l',
      hl: ['F_упр', 'k', 'Δ', 'l'],
      params: { k: 100, dl: 6, ...ON, compare: 0 },
    },
    {
      chapter: 'формула',
      kind: 'formula',
      caption: 'Жёсткость — сила на каждый метр удлинения. Единица жёсткости — ньютон на метр.',
      formula: 'k = \\frac{F_{упр}}{\\Delta l}',
      hl: ['k', 'F_упр', 'Δ', 'l'],
      params: { k: 200, dl: 5, ...ON },
    },
    {
      chapter: 'пример',
      kind: 'example',
      caption: 'Пружину жёсткостью 200 Н/м растянули на 5 см. Найдём силу упругости.',
      given: ['k = 200\\ Н/м', '\\Delta l = 5\\ см'],
      steps: [
        '\\Delta l = 5\\ см = 0{,}05\\ м',
        'F_{упр} = k\\Delta l',
        'F_{упр} = 200 \\cdot 0{,}05 = 10\\ Н',
      ],
      params: { k: 200, dl: 5, ...ON },
    },
    {
      chapter: 'главное',
      kind: 'summary',
      caption: 'Что запомнить про закон Гука.',
      points: [
        'Сила упругости тянет пружину обратно, к начальной длине.',
        'Пока пружина не испорчена, сила прямо пропорциональна удлинению.',
        'Закон Гука: $F_{упр} = k\\Delta l$. Жёсткость k измеряют в Н/м.',
        'В формулу удлинение подставляют в метрах: 5 см — это 0,05 м.',
      ],
      params: { k: 100, dl: 6, ...ON, compare: 0 },
    },
  ],
  quiz: [
    {
      q: 'Удлинение увеличили в 2 раза, пружина та же. Как изменится сила упругости?',
      options: ['Не изменится', 'Увеличится в 2 раза', 'Увеличится в 4 раза'],
      correct: 1,
      why: 'По закону Гука $F_{упр} = k\\Delta l$. Жёсткость та же, удлинение вдвое — и сила вдвое.',
    },
    {
      q: 'Две пружины растянули на одно и то же. У второй жёсткость вдвое больше. Что верно?',
      options: ['Они тянут одинаково', 'Сильнее тянет первая', 'Вторая тянет в два раза сильнее'],
      correct: 2,
      why: 'При одном и том же удлинении сила пропорциональна жёсткости. Вдвое больше k — вдвое больше сила.',
    },
    {
      q: 'Жёсткость 100 Н/м, а в формулу подставили 5 вместо 0,05 м. Что получится?',
      options: ['Верная сила', 'Сила в 100 раз больше настоящей', 'Сила в 100 раз меньше'],
      correct: 1,
      why: '5 см = 0,05 м. k стоит в Н/м, поэтому удлинение нужно в метрах. Пятёрка вместо 0,05 даёт ответ в 100 раз больше.',
    },
  ],
  controls: [
    { key: 'dl', label: 'Удлинение Δl', min: 0, max: DL_MAX, step: 0.5, unit: 'см', digits: 1 },
    { key: 'k', label: 'Жёсткость пружины k', min: 50, max: 200, step: 10, unit: 'Н/м', digits: 0 },
  ],
  Scene,
};
