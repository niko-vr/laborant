import { C, fadeIn, Label, num, Stage } from '../../kit';
import { MathText } from '../../math';
import type { Explainer, SceneProps } from '../../types';

const FOIL_X = 190;
const NUCLEI_Y = [70, 150, 230];
const CLOUD_R = 38;
const START_X = 20;
const SPEED = 110;
const STEP = 1 / 120;
const SPAWN = 0.4;
const LANES = [128, 188, 40, 262, 100, 212, 20, 280, 151.5, 172, 108, 250, 226, 74, 135, 195];
const PERIOD = LANES.length * SPAWN;
const MAX_STEPS = 1100;

type Track = { xs: Float32Array; ys: Float32Array; n: number; angle: number };

const cache = new Map<string, Track[]>();

/** Расстояние наибольшего сближения при лобовом ударе, px: d ∝ Z/E. */
const closest = (Z: number, E: number) => (0.24 * Z) / E;

function simulate(Z: number, E: number): Track[] {
  const key = `${Z}|${E}`;
  const hit = cache.get(key);
  if (hit) return hit;
  const d = closest(Z, E);
  const K = (d * SPEED * SPEED) / 2;
  const tracks = LANES.map((y0) => {
    const xs = new Float32Array(MAX_STEPS);
    const ys = new Float32Array(MAX_STEPS);
    let x = START_X;
    let y = y0;
    let vx = SPEED;
    let vy = 0;
    let n = 0;
    while (n < MAX_STEPS) {
      xs[n] = x;
      ys[n] = y;
      n += 1;
      let ax = 0;
      let ay = 0;
      for (const ny of NUCLEI_Y) {
        const dx = x - FOIL_X;
        const dy = y - ny;
        const r2 = Math.max(dx * dx + dy * dy, 2.25);
        const r = Math.sqrt(r2);
        ax += (K * dx) / (r2 * r);
        ay += (K * dy) / (r2 * r);
      }
      vx += ax * STEP;
      vy += ay * STEP;
      x += vx * STEP;
      y += vy * STEP;
      if (x > 380 || x < -20 || y < -20 || y > 320) break;
    }
    return { xs, ys, n, angle: (Math.atan2(Math.abs(vy), vx) * 180) / Math.PI };
  });
  cache.set(key, tracks);
  return tracks;
}

function Scene({ params, t, beat }: SceneProps) {
  const { Z, E, nuclei, stats } = params;
  const free = beat === null;
  const tracks = simulate(Z, E);
  const nucleiOn = free || nuclei > 0;
  const statsOn = free || stats > 0;
  const nucleiA = free ? 1 : fadeIn(t, 0.1, 0.45);
  const statsA = free ? 1 : fadeIn(t, 0.05, 0.4);

  const alphas: JSX.Element[] = [];
  tracks.forEach((tr, i) => {
    const age = (((t + 3.6 - i * SPAWN) % PERIOD) + PERIOD) % PERIOD;
    const idx = Math.floor(age / STEP);
    if (idx >= tr.n) return;
    const x = tr.xs[idx];
    const y = tr.ys[idx];
    const back = Math.max(0, idx - 6);
    const turned = Math.abs(Math.atan2(y - tr.ys[back], x - tr.xs[back])) > (12 * Math.PI) / 180;
    const from = Math.max(0, idx - (turned ? 170 : 60));
    const pts: string[] = [];
    for (let k = from; k <= idx; k += 5) pts.push(`${tr.xs[k].toFixed(1)},${tr.ys[k].toFixed(1)}`);
    pts.push(`${x.toFixed(1)},${y.toFixed(1)}`);
    const o = Math.min(1, age / 0.25);
    alphas.push(
      <g key={i} opacity={o}>
        <polyline points={pts.join(' ')} fill="none" stroke={turned ? C.spark : C.violet} strokeWidth={2} strokeLinecap="round" strokeLinejoin="round" opacity={0.55} />
        <circle cx={x} cy={y} r={5} fill={C.violet} stroke={C.ink} strokeWidth={1.8} />
      </g>,
    );
  });

  const over30 = tracks.filter((tr) => tr.angle > 30).length;
  const backCount = tracks.filter((tr) => tr.angle > 90).length;
  const gold = Z >= 70;

  return (
    <Stage label="Опыт Резерфорда: альфа-частицы проходят сквозь фольгу">
      <rect x={4} y={14} width={10} height={272} rx={4} fill={C.table} stroke={C.ink2} strokeWidth={2} />

      {NUCLEI_Y.map((ny) => (
        <circle key={ny} cx={FOIL_X} cy={ny} r={CLOUD_R} fill={C.table} stroke={C.line} strokeWidth={2} strokeDasharray="5 5" opacity={0.9} />
      ))}

      {alphas}

      {nucleiOn && (
        <g opacity={nucleiA}>
          {NUCLEI_Y.map((ny) => (
            <circle key={ny} cx={FOIL_X} cy={ny} r={4.5} fill={C.spark} stroke={C.ink} strokeWidth={2} />
          ))}
          <rect x={78} y={42} width={58} height={18} rx={4} fill={C.paper} stroke={C.line} strokeWidth={1.5} />
          <Label x={84} y={55} size={12} color={C.spark}>
            ядро +
          </Label>
        </g>
      )}

      <rect x={16} y={2} width={108} height={16} rx={4} fill={C.paper} stroke={C.line} strokeWidth={1.2} />
      <MathText x={22} y={14} size={12} tex={"\\alpha"} />
      <Label x={36} y={14} size={12}>
        частицы
      </Label>

      <rect x={FOIL_X - 58} y={280} width={116} height={16} rx={4} fill={C.paper} stroke={C.line} strokeWidth={1.2} />
      {gold ? (
        <Label x={FOIL_X} y={292} anchor="middle" size={12} color={C.ink2}>
          золотая фольга
        </Label>
      ) : (
        <MathText x={FOIL_X} y={292} anchor="middle" size={13} color={C.ink2} tex={`Z = ${Math.round(Z)}`} />
      )}

      {statsOn && (
        <g opacity={statsA}>
          <rect x={246} y={6} width={108} height={68} rx={8} fill={C.paper} stroke={C.line} strokeWidth={1.5} />
          <MathText x={350} y={22} anchor="end" size={12} tex={`Z = ${Math.round(Z)}`} />
          <MathText x={350} y={38} anchor="end" size={12} tex={`E = ${num(E, 1)}\\ \\text{МэВ}`} />
          <MathText x={350} y={54} anchor="end" size={12} color={C.spark} tex={`\\theta > 30\\deg:\\ ${over30}`} />
          <MathText x={350} y={70} anchor="end" size={12} color={C.spark} tex={`\\theta > 90\\deg:\\ ${backCount}`} />
        </g>
      )}
    </Stage>
  );
}

const ON = { nuclei: 1, stats: 1 };

export const rutherford: Explainer = {
  id: 'xi-rutherford',
  grade: 'XI',
  theme: 6,
  title: 'Ядерная модель атома',
  initial: { Z: 79, E: 6, ...ON },
  glossary: {
    r_min: { name: 'наименьшее расстояние от альфа-частицы до центра ядра при лобовом ударе', unit: 'м' },
    E: { name: 'кинетическая энергия альфа-частицы', unit: 'Дж' },
  },
  beats: [
    {
      chapter: 'явление',
      caption: 'Пучок альфа-частиц — это ядра гелия — летит на тонкую золотую фольгу.',
      params: { Z: 79, E: 6, nuclei: 0, stats: 0 },
    },
    {
      chapter: 'явление',
      caption: 'Почти все летят прямо. Лишь редкие резко сворачивают, а некоторые отскакивают назад.',
      params: { Z: 79, E: 6, nuclei: 0, stats: 0 },
    },
    {
      chapter: 'просто',
      caption: 'Как пули сквозь редкий забор: если заряд размазан по атому, все частицы лишь чуть-чуть виляют.',
      params: { Z: 79, E: 6, nuclei: 0, stats: 1 },
    },
    {
      chapter: 'просто',
      caption: 'Как мяч о тонкий столб: поворачивает только тот, кто пролетел рядом с крошечным тяжёлым ядром.',
      params: { Z: 79, E: 6, nuclei: 1, stats: 1 },
    },
    {
      chapter: 'просто',
      caption: 'Меньше заряд ядра — слабее толчок, будто пружина мягче. Крутые повороты почти пропадают.',
      params: { Z: 25, E: 6, nuclei: 1, stats: 1 },
    },
    {
      chapter: 'формула',
      kind: 'formula',
      caption: 'При лобовом ударе энергия движения целиком уходит на отталкивание. Так связаны энергия и расстояние.',
      formula: 'E = \\frac{1}{4\\pi\\varepsilon_0}\\frac{2Ze^2}{r_{min}}',
      hl: ['E', 'r_min'],
      params: { Z: 79, E: 6, ...ON },
    },
    {
      chapter: 'формула',
      kind: 'formula',
      caption: 'Чем больше энергия частицы, тем ближе она подлетает. Больше заряд ядра — наоборот, останавливается дальше.',
      formula: 'r_{min} = \\frac{1}{4\\pi\\varepsilon_0}\\frac{2Ze^2}{E}',
      hl: ['Z', 'e'],
      params: { Z: 79, E: 6, ...ON },
    },
    {
      chapter: 'пример',
      kind: 'example',
      caption: 'Альфа-частица с энергией 5 МэВ летит прямо в ядро золота. Найдём, где она остановится.',
      given: ['Z = 79', 'E = 8{,}0 \\cdot 10^{-13}\\ \\text{Дж}', 'e = 1{,}6 \\cdot 10^{-19}\\ \\text{Кл}', '\\frac{1}{4\\pi\\varepsilon_0} = 9 \\cdot 10^{9}\\ \\text{Н}\\cdot\\text{м}^2/\\text{Кл}^2'],
      steps: [
        'r_{min} = \\frac{1}{4\\pi\\varepsilon_0}\\cdot\\frac{2Ze^2}{E}',
        '2Ze^2 = 2 \\cdot 79 \\cdot (1{,}6 \\cdot 10^{-19})^2 = 4{,}04 \\cdot 10^{-36}',
        '\\frac{1}{4\\pi\\varepsilon_0}\\cdot 2Ze^2 = 9 \\cdot 10^{9} \\cdot 4{,}04 \\cdot 10^{-36} = 3{,}64 \\cdot 10^{-26}',
        'r_{min} = \\frac{3{,}64 \\cdot 10^{-26}}{8{,}0 \\cdot 10^{-13}} = 4{,}55 \\cdot 10^{-14}\\ \\text{м}',
      ],
      params: { Z: 79, E: 5, ...ON },
    },
    {
      chapter: 'главное',
      kind: 'summary',
      caption: 'Запомни, что опыт Резерфорда рассказал об атоме.',
      points: [
        'Атом почти пустой: большинство альфа-частиц летит сквозь фольгу прямо.',
        'В центре — крошечное тяжёлое ядро с положительным зарядом, в нём почти вся масса.',
        'Чем ближе пролёт и чем больше заряд ядра, тем сильнее отклонение.',
        'При лобовом ударе $r_{min} = \\frac{1}{4\\pi\\varepsilon_0}\\frac{2Ze^2}{E}$.',
      ],
      params: { Z: 79, E: 6, ...ON },
    },
  ],
  quiz: [
    {
      q: 'Почему почти все альфа-частицы пролетают фольгу, почти не сворачивая?',
      options: ['Атом почти пустой, ядро очень маленькое', 'У золота нет электрического заряда', 'Фольга горячая, и частицы не успевают отклониться'],
      correct: 0,
      why: 'Заряд и масса собраны в крошечном ядре. Мимо него, сквозь пустое место атома, частица летит прямо.',
    },
    {
      q: 'Энергию альфа-частиц увеличили, заряд ядра тот же. Что станет с наименьшим расстоянием сближения?',
      options: ['Оно уменьшится: быстрая частица подходит ближе', 'Оно увеличится', 'Оно не изменится'],
      correct: 0,
      why: 'Энергия стоит в знаменателе: $r_{min} = \\frac{1}{4\\pi\\varepsilon_0}\\frac{2Ze^2}{E}$. Больше $E$ — меньше расстояние.',
    },
    {
      q: 'Редкие альфа-частицы отскакивают назад. О чём это говорит?',
      options: ['Электроны тяжелее ядра', 'В атоме есть маленькое плотное положительное ядро', 'Атом сплошной и не пускает частицы внутрь'],
      correct: 1,
      why: 'Назад частицу может бросить только тяжёлый сосредоточенный заряд. Значит, в центре атома есть ядро.',
    },
  ],
  controls: [
    { key: 'Z', label: 'Заряд ядра $Z$', min: 10, max: 79, step: 1, unit: 'e', digits: 0 },
    { key: 'E', label: 'Энергия $\\alpha$-частиц', min: 3, max: 9, step: 0.5, unit: 'МэВ', digits: 1 },
  ],
  Scene,
};
