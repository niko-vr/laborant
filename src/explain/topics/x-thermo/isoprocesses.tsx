import { C, fadeIn, Graph, Label, Stage } from '../../kit';
import { MathText } from '../../math';
import type { Explainer, SceneProps } from '../../types';
import { clamp, ease, makeMols, mix, molU, useAccum, useSmooth } from './common';

const MOLS = makeMols(14, 3);
const CX0 = 26;
const CW = 108;
const CBOT = 228;
const CTOP = 92;
const PER_V = 64;
const R = 5;
const GX = 188;
const GY = 64;
const GS = 132;
const AX = 2.5;
const LOOP = 1.7;

const NAMES = ['Изотермический', 'Изобарный', 'Изохорный'];
const LAWS = ['pV = \\text{const}', '\\frac{V}{T} = \\text{const}', '\\frac{p}{T} = \\text{const}'];
const COLORS = [C.volt, C.ok, C.spark];
const AXES: [string, string][] = [
  ['V', 'p'],
  ['T', 'V'],
  ['T', 'p'],
];

type State = { p: number; V: number; T: number };

function state(proc: number, s: number): State {
  const k = 2 ** s;
  if (proc === 0) return { p: 1 / k, V: k, T: 1 };
  if (proc === 1) return { p: 1, V: k, T: k };
  return { p: k, V: 1, T: k };
}

const pick = (st: State, g: number): [number, number] => (g === 0 ? [st.V, st.p] : g === 1 ? [st.T, st.V] : [st.T, st.p]);

function curve(proc: number, g: number, from: number, to: number): [number, number][] {
  const pts: [number, number][] = [];
  for (let i = 0; i <= 40; i += 1) pts.push(pick(state(proc, from + ((to - from) * i) / 40), g));
  return pts;
}

function Flame({ x, y, k }: { x: number; y: number; k: number }) {
  const h = 14 + 18 * k;
  return (
    <g>
      <path d={`M${x} ${y - h} C${x + 12} ${y - h * 0.45} ${x + 12} ${y} ${x} ${y} C${x - 12} ${y} ${x - 12} ${y - h * 0.45} ${x} ${y - h} Z`} fill={C.spark} stroke={C.ink} strokeWidth={2} strokeLinejoin="round" />
      <path d={`M${x} ${y - h * 0.5} C${x + 5} ${y - h * 0.25} ${x + 5} ${y} ${x} ${y} C${x - 5} ${y} ${x - 5} ${y - h * 0.25} ${x} ${y - h * 0.5} Z`} fill={C.lamp} />
    </g>
  );
}

function Scene({ params, t, beat }: SceneProps) {
  const free = beat === null;
  const on = (flag: number) => free || flag > 0;
  const pop = (flag: number) => (free ? 1 : flag > 0 ? fadeIn(t, 0.05, 0.45) : 0);
  const touring = !free && params.tour > 0;
  const loopT = ((t % LOOP) + LOOP) % LOOP;
  const proc = touring ? Math.floor(t / LOOP) % 3 : clamp(Math.round(params.proc) - 1, 0, 2);
  const g = touring ? 0 : clamp(Math.round(params.g) - 1, 0, 2);
  const played = touring ? 0.85 * ease((loopT - 0.1) / 1.15) : 0.85 * ease((t - 0.3) / 2.4);
  const sTarget = free ? params.s : played;
  const sSmooth = useSmooth(sTarget, t, 0.12);
  const s = free ? sSmooth : sTarget;

  const st = state(proc, s);
  const color = COLORS[proc];
  const h = PER_V * st.V;
  const top = CBOT - h;
  const vPx = 56 * Math.sqrt(st.T);
  const lx = CW - 2 * R;
  const ly = Math.max(12, h - 2 * R);
  const px = useAccum(t, vPx / lx);
  const py = useAccum(t, vPx / ly);
  const col = mix(C.volt, C.spark, (st.T - 0.5) / 1.5);
  const dT = st.T - 1;

  const gx = (v: number) => GX + (v / AX) * GS;
  const gy = (v: number) => GY + GS - (v / AX) * GS;
  const [ax, ay] = AXES[g];
  const [dotX, dotY] = pick(st, g);

  const series: { points: [number, number][]; color?: string; dashed?: boolean }[] = [];
  if (touring) {
    for (let i = 0; i < 3; i += 1) series.push({ points: curve(i, 0, -1, 1), color: COLORS[i], dashed: true });
  } else {
    const full = curve(proc, g, -1, 1);
    if ((proc === 1 && g === 1) || (proc === 2 && g === 2)) series.push({ points: [[0, 0], full[0]], color: C.muted, dashed: true });
    series.push({ points: full, color: C.muted, dashed: true });
  }
  series.push({ points: curve(proc, g, 0, s), color });
  const [startX, startY] = pick(state(proc, 0), g);

  return (
    <Stage label="Изопроцессы идеального газа и их графики">
      {on(params.labels) && (
        <g opacity={pop(params.labels)}>
          <Label x={12} y={22} size={15} color={color}>
            {NAMES[proc]}
          </Label>
        </g>
      )}
      {on(params.eq) && !touring && (
        <g opacity={pop(params.eq)}>
          <MathText x={12} y={44} size={15} color={C.ink} tex={LAWS[proc]} />
        </g>
      )}

      {proc === 0 && <rect x={CX0 - 14} y={148} width={CW + 28} height={96} rx={10} fill={C.water} stroke={C.volt} strokeWidth={2} />}
      <rect x={CX0} y={top} width={CW} height={h} fill={C.paper} />
      <clipPath id="x-iso-clip">
        <rect x={CX0 + 1} y={top} width={CW - 2} height={Math.max(h, 1)} />
      </clipPath>
      <g clipPath="url(#x-iso-clip)">
        {MOLS.map((m, i) => {
          const [ux, uy] = molU(m, px, py);
          return <circle key={i} cx={CX0 + R + ux * lx} cy={CBOT - R - uy * ly} r={R} fill={col} stroke={C.ink} strokeWidth={1.5} />;
        })}
      </g>
      <path d={`M${CX0} ${CTOP} V${CBOT} H${CX0 + CW} V${CTOP}`} fill="none" stroke={C.ink} strokeWidth={3.5} strokeLinecap="round" strokeLinejoin="round" />
      <rect x={CX0 - 1} y={top - 8} width={CW + 2} height={8} rx={2} fill={C.table} stroke={C.ink} strokeWidth={2.5} />
      {proc === 1 ? (
        <g>
          <rect x={CX0 + 24} y={top - 30} width={CW - 48} height={22} rx={4} fill={C.ink2} stroke={C.ink} strokeWidth={2} />
          <MathText x={CX0 + CW / 2} y={top - 14} anchor="middle" size={13} color={C.paper} tex="m" />
        </g>
      ) : (
        <g>
          <line x1={CX0 + CW / 2} y1={top - 8} x2={CX0 + CW / 2} y2={top - 26} stroke={C.ink} strokeWidth={3} strokeLinecap="round" />
          <rect x={CX0 + CW / 2 - 14} y={top - 32} width={28} height={7} rx={3} fill={C.ink2} />
        </g>
      )}
      {proc === 2 && (
        <g fill={C.spark} stroke={C.ink} strokeWidth={2}>
          <rect x={CX0 - 12} y={CBOT - PER_V - 16} width={14} height={9} rx={2} />
          <rect x={CX0 + CW - 2} y={CBOT - PER_V - 16} width={14} height={9} rx={2} />
        </g>
      )}
      {proc === 0 && (
        <Label x={CX0 + CW / 2} y={CBOT + 22} anchor="middle" size={12} color={C.volt}>
          водяная баня
        </Label>
      )}
      {proc !== 0 && dT > 0.04 && <Flame x={CX0 + CW / 2} y={CBOT + 34} k={clamp(dT, 0, 1)} />}
      {proc !== 0 && dT < -0.04 && (
        <g fill={C.water} stroke={C.volt} strokeWidth={2} strokeLinejoin="round">
          <rect x={CX0 + 6} y={CBOT + 10} width={22} height={18} rx={4} />
          <rect x={CX0 + 34} y={CBOT + 14} width={22} height={14} rx={4} />
          <rect x={CX0 + 62} y={CBOT + 8} width={22} height={20} rx={4} />
        </g>
      )}

      {on(params.graph) && (
        <g opacity={pop(params.graph)}>
          <Graph x={GX} y={GY} w={GS} h={GS} xMax={AX} yMin={0} yMax={AX} xLabel="" yLabel="" series={series} />
          <MathText x={GX + 8} y={GY - 8} size={12} color={C.ink2} tex={ay} />
          <MathText x={GX + GS - 2} y={GY + GS + 16} size={12} anchor="end" color={C.ink2} tex={ax} />
          <circle cx={gx(startX)} cy={gy(startY)} r={4} fill={C.paper} stroke={C.ink} strokeWidth={2} />
          {touring && (
            <>
              <MathText x={250} y={80} size={13} color={COLORS[2]} tex="V" />
              <MathText x={gx(2.2)} y={gy(1.42)} size={13} color={COLORS[1]} tex="p" />
              <MathText x={gx(2.15)} y={gy(0.16) + 4} size={13} color={COLORS[0]} tex="T" />
            </>
          )}
          <circle cx={gx(dotX)} cy={gy(dotY)} r={6.5} fill={color} stroke={C.ink} strokeWidth={2} />
        </g>
      )}
    </Stage>
  );
}

const OFF = { graph: 0, labels: 0, eq: 0, tour: 0 };
const ON = { graph: 1, labels: 1, eq: 1, tour: 0 };

export const isoprocesses: Explainer = {
  id: 'x-isoprocesses',
  grade: 'X',
  theme: 1,
  title: 'Изотермический, изобарный и изохорный процессы изменения состояния идеального газа',
  initial: { proc: 1, s: 0.6, g: 1, ...ON },
  glossary: {
    p: { name: 'давление газа', unit: 'Па' },
    T: { name: 'абсолютная температура', unit: 'К' },
    V: { name: 'объём данной порции газа', unit: 'м³' },
    T_1: { name: 'начальная температура', unit: 'К' },
    T_2: { name: 'конечная температура', unit: 'К' },
    V_1: { name: 'начальный объём', unit: 'л' },
    V_2: { name: 'конечный объём', unit: 'л' },
    m: { name: 'масса гири на поршне', unit: 'кг' },
  },
  beats: [
    {
      chapter: 'явление',
      caption: 'Газ стоит в тёплой воде и расширяется. Температура та же, а поршень уходит вверх — давление падает.',
      params: { proc: 1, g: 1, ...OFF },
    },
    {
      chapter: 'явление',
      caption: 'Теперь подогреем цилиндр с подвижным поршнем. Поршень сам ползёт вверх, объём растёт.',
      params: { proc: 2, g: 2, ...OFF },
    },
    {
      chapter: 'просто',
      caption: 'Водяная баня держит температуру, как термос. Молекулы так же быстры, но места больше — в стенку они бьют реже.',
      params: { proc: 1, g: 1, ...OFF, labels: 1 },
    },
    {
      chapter: 'просто',
      caption: 'На поршне гиря, он ездит свободно. Нагрев толкает поршень, пока давление снова не станет прежним. Как крышка на кастрюле.',
      params: { proc: 2, g: 2, ...OFF, labels: 1 },
    },
    {
      chapter: 'просто',
      caption: 'Поршень заперт. Объёму некуда расти, удары при нагреве сильнее — растёт давление. Так греется закрытая канистра на солнце.',
      params: { proc: 3, g: 3, ...OFF, labels: 1 },
    },
    {
      chapter: 'формула',
      kind: 'formula',
      caption: 'Изотермический процесс: температура постоянна, и произведение давления на объём не меняется.',
      formula: 'pV = \\text{const}',
      hl: ['p', 'V'],
      params: { proc: 1, g: 1, ...ON },
    },
    {
      chapter: 'формула',
      kind: 'formula',
      caption: 'Изобарный процесс: давление постоянно. Во сколько раз выросла температура, во столько же вырос объём.',
      formula: '\\frac{V}{T} = \\text{const}',
      hl: ['V', 'T'],
      params: { proc: 2, g: 2, ...ON },
    },
    {
      chapter: 'формула',
      kind: 'formula',
      caption: 'Изохорный процесс: объём постоянен. Давление и температура растут в одно и то же число раз.',
      formula: '\\frac{p}{T} = \\text{const}',
      hl: ['p', 'T'],
      params: { proc: 3, g: 3, ...ON },
    },
    {
      chapter: 'пример',
      kind: 'example',
      caption: 'Воздух под поршнем нагрели изобарно. Начальный объём 4 литра. Каким он стал?',
      given: ['p = \\text{const}', 'T_1 = 280\\ К', 'T_2 = 350\\ К', 'V_1 = 4\\ л'],
      steps: [
        '\\frac{V_2}{T_2} = \\frac{V_1}{T_1}',
        'V_2 = V_1 \\frac{T_2}{T_1}',
        '\\frac{T_2}{T_1} = \\frac{350}{280} = 1{,}25',
        'V_2 = 4 \\cdot 1{,}25 = 5\\ л',
      ],
      params: { proc: 2, g: 2, ...ON },
    },
    {
      chapter: 'главное',
      kind: 'summary',
      caption: 'Три процесса и три постоянные величины. Запомни, что именно не меняется.',
      points: [
        'Изотерма: $T$ постоянна, $pV = \\text{const}$. Больше объём — меньше давление.',
        'Изобара: $p$ постоянно, $\\frac{V}{T} = \\text{const}$. Нагрев увеличивает объём.',
        'Изохора: $V$ постоянен, $\\frac{p}{T} = \\text{const}$. Нагрев поднимает давление.',
        'Это для одной и той же порции идеального газа.',
        'На графике $p$–$V$ изотерма — гипербола, изобара горизонтальна, изохора вертикальна.',
      ],
      params: { proc: 1, g: 1, ...ON, eq: 0, tour: 1 },
    },
  ],
  quiz: [
    {
      q: 'Газ расширяется в тёплой ванне, температура не меняется. Что с давлением?',
      options: ['Растёт', 'Падает', 'Не меняется'],
      correct: 1,
      why: 'Это изотерма: $pV = \\text{const}$. Объём вырос — давление уменьшилось, удары о стенку реже.',
    },
    {
      q: 'Закрытую бутылку с воздухом вынесли на солнце, объём не изменился. Что вырастет?',
      options: ['Только температура', 'Температура и давление', 'Только объём'],
      correct: 1,
      why: 'Объём постоянен — это изохора. $\\frac{p}{T} = \\text{const}$: нагрев поднимает и давление.',
    },
    {
      q: 'При изобарном нагреве температура выросла в 2 раза. Что с объёмом?',
      options: ['Не изменился', 'Вырос в 2 раза', 'Упал в 2 раза'],
      correct: 1,
      why: 'На изобаре $\\frac{V}{T} = \\text{const}$, поэтому объём растёт во столько же раз, во сколько температура.',
    },
  ],
  controls: [
    { key: 'proc', label: 'Процесс', min: 1, max: 3, step: 1, options: ['изотермический', 'изобарный', 'изохорный'] },
    { key: 's', label: 'Изменение состояния', min: -1, max: 1, step: 0.05, digits: 2 },
    { key: 'g', label: 'График', min: 1, max: 3, step: 1, options: ['p–V', 'V–T', 'p–T'] },
  ],
  Scene,
};
