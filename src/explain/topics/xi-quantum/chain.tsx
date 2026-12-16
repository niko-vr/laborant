import type { ReactNode } from 'react';
import { ARENA, ROD_W, ROD_X, rodBottom, simulateChain, type ChainSim } from './chainSim';
import { C, fadeIn, Label, Stage } from '../../kit';
import { MathText } from '../../math';
import type { Explainer, SceneProps } from '../../types';

const STORY_SPEED = 0.36;
const FREE_SPEED = 0.65;
const FLASH = 0.35;
const SPLIT = 0.4;
const NUCLEUS_R = 8;

const cache = new Map<string, ChainSim>();
const simFor = (n: number, rods: number) => {
  const key = `${n}|${rods}`;
  let s = cache.get(key);
  if (!s) {
    s = simulateChain(n, rods);
    cache.set(key, s);
  }
  return s;
};

/** Подпись с «обводкой» цвета листа, чтобы читалась поверх ядер. */
function Tag({ x, y, children, color = C.ink, anchor = 'middle' }: { x: number; y: number; children: ReactNode; color?: string; anchor?: 'start' | 'middle' | 'end' }) {
  return (
    <text x={x} y={y} fill={color} fontSize={13} fontWeight={800} textAnchor={anchor} stroke={C.paper} strokeWidth={5} strokeLinejoin="round" paintOrder="stroke" style={{ fontFamily: 'Nunito, system-ui' }}>
      {children}
    </text>
  );
}

function storyTau(phase: number, t: number) {
  if (phase <= 0) return t * STORY_SPEED;
  if (phase === 1) return (3.5 + t) * STORY_SPEED;
  if (phase === 2) return (8 + t) * STORY_SPEED;
  if (phase === 3) return 1.2 + t * 0.45;
  return 1.4 + t * 0.5;
}

function Scene({ params, t, beat }: SceneProps) {
  const { n, rods, phase, count, tag } = params;
  const free = beat === null;
  const sim = simFor(n, rods);
  const loop = sim.end + 1.8;
  const tau = free ? (t * FREE_SPEED) % loop : storyTau(phase, t);

  const fissioned = sim.nuclei.filter((nu) => nu.fissionAt <= tau).length;
  const first = sim.nuclei.reduce((a, c) => (c.fissionAt < a.fissionAt ? c : a), sim.nuclei[0]);
  const flying: JSX.Element[] = [];
  const head: { x: number; y: number }[] = [];
  let inFlight = 0;
  sim.neutrons.forEach((nt, i) => {
    const age = tau - nt.birth;
    if (age < 0 || tau > nt.end + (nt.fate === 'absorbed' ? 0.25 : 0)) return;
    const x = nt.x0 + nt.vx * Math.min(age, nt.end - nt.birth);
    const y = nt.y0 + nt.vy * Math.min(age, nt.end - nt.birth);
    if (tau >= nt.end) {
      flying.push(<circle key={i} cx={x} cy={y} r={4 + 14 * (tau - nt.end)} fill="none" stroke={C.ink2} strokeWidth={2} opacity={1 - (tau - nt.end) / 0.25} />);
      return;
    }
    inFlight += 1;
    const sp = Math.hypot(nt.vx, nt.vy);
    if (i === 0) head[0] = { x, y };
    flying.push(
      <g key={i}>
        <line x1={x} y1={y} x2={x - (nt.vx / sp) * 12} y2={y - (nt.vy / sp) * 12} stroke={C.ink2} strokeWidth={2} strokeLinecap="round" opacity={0.45} />
        <circle cx={x} cy={y} r={4} fill={C.lamp} stroke={C.ink} strokeWidth={1.8} />
      </g>,
    );
  });

  const bottom = rodBottom(rods);
  const firstNeutron = head[0];
  const showHit = !free && tag > 0 && phase <= 0;
  const showSplit = !free && tag > 0 && phase === 1;
  const showRodName = rods > 0 && (free || tag > 0);
  const showLegend = free && tag > 0;
  const showCount = free || count > 0;

  return (
    <Stage label="Цепная реакция деления ядер урана">
      <rect x={ARENA.x0} y={ARENA.y0} width={ARENA.x1 - ARENA.x0} height={ARENA.y1 - ARENA.y0} rx={12} fill={C.table} stroke={C.line} strokeWidth={2} opacity={0.7} />

      {sim.nuclei.map((nu, i) => {
        const since = tau - nu.fissionAt;
        if (since < 0) return <circle key={i} cx={nu.x} cy={nu.y} r={NUCLEUS_R} fill={C.violet} stroke={C.ink} strokeWidth={2} />;
        const off = 9 * Math.min(1, since / SPLIT);
        return (
          <g key={i}>
            <circle cx={nu.x + nu.ux * off} cy={nu.y + nu.uy * off} r={5.5} fill={C.spark} stroke={C.ink} strokeWidth={1.8} />
            <circle cx={nu.x - nu.ux * off} cy={nu.y - nu.uy * off} r={5.5} fill={C.spark} stroke={C.ink} strokeWidth={1.8} />
            {since < FLASH && <circle cx={nu.x} cy={nu.y} r={8 + 24 * (since / FLASH)} fill="none" stroke={C.lamp} strokeWidth={3.5} opacity={1 - since / FLASH} />}
          </g>
        );
      })}

      {rods > 0 &&
        ROD_X.map((rx) => (
          <rect key={rx} x={rx - ROD_W / 2} y={ARENA.y0} width={ROD_W} height={bottom - ARENA.y0} rx={3} fill={C.ink2} stroke={C.ink} strokeWidth={2} />
        ))}

      {flying}

      {showHit && first && firstNeutron && (
        <g opacity={fadeIn(t, 0.15)}>
          <Tag x={Math.max(40, Math.min(300, firstNeutron.x))} y={Math.max(48, firstNeutron.y - 14)}>
            нейтрон
          </Tag>
        </g>
      )}
      {showHit && first && (
        <g opacity={fadeIn(t, 0.15)}>
          <rect x={first.x + 12} y={first.y - 16} width={58} height={18} rx={4} fill={C.paper} stroke={C.line} strokeWidth={1.2} />
          <MathText x={first.x + 41} y={first.y - 3} anchor="middle" size={13} color={C.violet} tex={"{}^{235}\\text{U}"} />
        </g>
      )}
      {showSplit && tau > (first?.fissionAt ?? Infinity) && (
        <g opacity={fadeIn(tau - (first?.fissionAt ?? 0), 0.2, 0.4)}>
          <rect x={124} y={42} width={112} height={18} rx={4} fill={C.paper} stroke={C.line} strokeWidth={1.2} />
          <Label x={180} y={55} anchor="middle" size={12} color={C.spark}>
            2–3 нейтрона
          </Label>
        </g>
      )}
      {showRodName && (
        <Tag x={(ROD_X[0] + ROD_X[1]) / 2} y={28}>
          поглотители
        </Tag>
      )}

      {showCount && (
        <Label x={14} y={24} size={15}>
          делений: {fissioned}
        </Label>
      )}
      {showCount && (
        <Label x={346} y={24} size={15} anchor="end" color={C.ink2}>
          нейтронов: {inFlight}
        </Label>
      )}

      {showLegend && (
        <g>
          <rect x={70} y={262} width={220} height={22} rx={6} fill={C.paper} stroke={C.line} strokeWidth={1.4} />
          <circle cx={84} cy={273} r={4} fill={C.lamp} stroke={C.ink} strokeWidth={1.4} />
          <Label x={92} y={277} size={11}>
            нейтрон
          </Label>
          <circle cx={158} cy={273} r={5} fill={C.violet} stroke={C.ink} strokeWidth={1.4} />
          <Label x={166} y={277} size={11}>
            уран
          </Label>
          <circle cx={214} cy={273} r={4.5} fill={C.spark} stroke={C.ink} strokeWidth={1.4} />
          <Label x={222} y={277} size={11}>
            осколки
          </Label>
        </g>
      )}
    </Stage>
  );
}

const ON = { phase: 2, count: 1, tag: 1 };

export const chain: Explainer = {
  id: 'xi-chain',
  grade: 'XI',
  theme: 7,
  title: 'Цепные ядерные реакции',
  initial: { n: 45, rods: 0, ...ON },
  glossary: {
    k: { name: 'коэффициент размножения нейтронов — во сколько раз их больше в следующем поколении' },
    N: { name: 'число нейтронов в новом поколении' },
    N_0: { name: 'число нейтронов в предыдущем поколении' },
    n: { name: 'число поколений' },
  },
  beats: [
    {
      chapter: 'явление',
      caption: 'Один нейтрон летит в ядро урана-235. Сейчас увидим, чем это кончится.',
      params: { n: 45, rods: 0, phase: 0, count: 0, tag: 1 },
    },
    {
      chapter: 'явление',
      caption: 'Ядро развалилось на два осколка и выбросило два или три новых нейтрона.',
      params: { n: 45, rods: 0, phase: 1, count: 0, tag: 1 },
    },
    {
      chapter: 'просто',
      caption: 'Как костёр: новые нейтроны зажигают соседние ядра, и реакция бежит сама, всё быстрее.',
      params: { n: 45, rods: 0, phase: 2, count: 1, tag: 0 },
    },
    {
      chapter: 'просто',
      caption: 'Маленький кусок — как спичка на ветру. Нейтроны улетают наружу, и цепь сразу обрывается.',
      params: { n: 10, rods: 0, phase: 3, count: 1, tag: 0 },
    },
    {
      chapter: 'просто',
      caption: 'Стержни-поглотители как мокрая ткань: забирают нейтроны, и делиться почти некому.',
      params: { n: 45, rods: 60, phase: 4, count: 1, tag: 1 },
    },
    {
      chapter: 'формула',
      kind: 'formula',
      caption: 'Коэффициент размножения показывает, во сколько раз нейтронов стало больше за одно поколение.',
      formula: 'k = \\frac{N}{N_0}',
      hl: ['k', 'N', 'N_0'],
      params: { n: 45, rods: 0, phase: 2, count: 1, tag: 0 },
    },
    {
      chapter: 'формула',
      kind: 'formula',
      caption: 'Если коэффициент больше единицы, каждое следующее поколение многочисленнее предыдущего.',
      formula: 'N = N_0 \\cdot k^{n}',
      hl: ['n', 'k'],
      params: { n: 45, rods: 0, phase: 2, count: 1, tag: 0 },
    },
    {
      chapter: 'пример',
      kind: 'example',
      caption: 'Нейтронов каждый раз вдвое больше. Сначала их 100. Сколько будет через 4 поколения?',
      given: ['k = 2', 'N_0 = 100', 'n = 4'],
      steps: ['N = N_0 \\cdot k^{n}', 'k^{n} = 2^{4} = 16', 'N = 100 \\cdot 16 = 1600'],
      params: { n: 45, rods: 0, phase: 2, count: 1, tag: 0 },
    },
    {
      chapter: 'главное',
      kind: 'summary',
      caption: 'Запомни, когда цепная реакция разрастается, а когда затухает.',
      points: [
        'Нейтрон делит ядро урана-235, вылетают 2–3 новых нейтрона, и те могут делить дальше.',
        'Коэффициент размножения $k = N/N_0$. При $k > 1$ цепь растёт, при $k < 1$ затухает.',
        'Через $n$ поколений нейтронов $N = N_0 k^n$.',
        'Мало вещества или вдвинуты стержни-поглотители — нейтроны теряются, реакция гаснет.',
      ],
      params: { n: 45, rods: 0, ...ON },
    },
  ],
  quiz: [
    {
      q: 'В маленьком куске урана цепная реакция затухает. Почему?',
      options: ['Нейтроны вылетают наружу и не попадают в другие ядра', 'Уран-235 в маленьком куске не делится', 'В маленьком куске нет нейтронов'],
      correct: 0,
      why: 'Для цепи нужно, чтобы новые нейтроны успели найти следующее ядро. Из маленького куска они улетают раньше.',
    },
    {
      q: 'Коэффициент размножения $k = 0{,}9$. Что будет с числом нейтронов?',
      options: ['Поколение за поколением их станет меньше, реакция затухнет', 'Реакция будет расти', 'Число нейтронов останется неизменным'],
      correct: 0,
      why: '$k < 1$ значит в следующем поколении нейтронов меньше, чем в этом. Каждое поколение беднее, цепь гаснет.',
    },
    {
      q: 'Было 100 нейтронов, $k = 2$. Сколько их в следующем поколении?',
      options: ['200', '50', '102'],
      correct: 0,
      why: 'По определению $k = N/N_0$, поэтому $N = k N_0 = 2 \\cdot 100 = 200$. Это одно поколение.',
    },
  ],
  controls: [
    { key: 'n', label: 'Число ядер урана', min: 10, max: 45, step: 5, digits: 0 },
    { key: 'rods', label: 'Стержни-поглотители', min: 0, max: 100, step: 10, unit: '%', digits: 0 },
  ],
  Scene,
};
