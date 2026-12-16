import { Arrow, C, fadeIn, Label, num, Stage } from '../../kit';
import { MathText } from '../../math';
import type { Explainer, SceneProps } from '../../types';
import { wavelengthColor } from './util';

const CX = 100;
const CY = 148;
const X_END = 236;
const V_PHOTON = 110;
const PACKET = 38;
const PHASE = 6;
const T_JUMP = 1.8;
const JUMP_DUR = 0.3;
const LEVEL_X1 = 274;
const LEVEL_X2 = 308;
const Y_ZERO = 40;
const Y_PER_EV = 16;

const orbitR = (n: number) => 14 + 5 * (n * n - 1);
const omega = (n: number) => (2 * Math.PI) / [1, 1, 2, 3, 6][n];
const energy = (n: number) => -13.6 / (n * n);
const levelY = (n: number) => Y_ZERO - energy(n) * Y_PER_EV;
const smooth = (x: number) => {
  const c = Math.max(0, Math.min(1, x));
  return c * c * (3 - 2 * c);
};

function packetPoints(left: number, cycles: number): string {
  const pts: string[] = [];
  for (let k = 0; k <= 30; k += 1) {
    const s = k / 30;
    const x = left + PACKET * s;
    if (x < 0 || x > X_END) continue;
    const y = CY + 6 * Math.sin(Math.PI * s) * Math.sin(2 * Math.PI * cycles * s);
    pts.push(`${x.toFixed(1)},${y.toFixed(1)}`);
  }
  return pts.join(' ');
}

/** Подписи уровней разводим, чтобы соседние n = 3 и n = 4 не сели друг на друга. */
function labelY(n: number): number {
  const rows = [4, 3, 2, 1].map((k) => ({ k, y: levelY(k) + 4 }));
  let prev = -1e9;
  const placed = new Map<number, number>();
  for (const row of rows) {
    const y = Math.max(row.y, prev + 15);
    placed.set(row.k, y);
    prev = y;
  }
  return placed.get(n) ?? levelY(n) + 4;
}

function Scene({ params, t, beat }: SceneProps) {
  const { n0, n1, levels, info, eq } = params;
  const free = beat === null;
  const fromN = Math.round(n0);
  const toN = Math.round(n1);
  const transition = fromN !== toN;

  const clock = t % (2 * PHASE);
  const phase = clock < PHASE ? 0 : 1;
  const tau = clock - phase * PHASE;
  const from = phase === 0 ? fromN : toN;
  const to = phase === 0 ? toN : fromN;
  const phaseAbsorbs = to > from;
  const jump = transition ? smooth((tau - T_JUMP) / JUMP_DUR) : 0;
  const rFrom = orbitR(from);
  const r = rFrom + (orbitR(to) - rFrom) * jump;
  const theta = tau < T_JUMP ? omega(from) * (tau - T_JUMP) : omega(to) * (tau - T_JUMP);
  const ex = CX + r * Math.cos(theta);
  const ey = CY - r * Math.sin(theta);
  const current = jump > 0.5 ? to : from;
  const lo = Math.min(from, to);
  const hi = Math.max(from, to);
  const eph = transition ? 13.6 * (1 / (lo * lo) - 1 / (hi * hi)) : 0;
  const lam = eph > 0 ? 1239.84 / eph : 0;
  const color = eph > 0 ? wavelengthColor(lam) : C.muted;
  const cycles = eph > 0 ? Math.max(1.1, Math.min(6, (2 * 650) / lam)) : 1;
  const x0 = CX + rFrom;

  let photon: string | null = null;
  if (transition) {
    const left = phaseAbsorbs ? x0 + (T_JUMP - 0.15 - tau) * V_PHOTON : x0 + (tau - T_JUMP - 0.05) * V_PHOTON - PACKET;
    const pts = packetPoints(left, cycles).split(' ').filter((q) => {
      const x = Number(q.split(',')[0]);
      return x >= x0;
    });
    if (pts.length > 1) photon = pts.join(' ');
  }
  const arrowOn = transition && tau > T_JUMP - 0.1 && tau < T_JUMP + 2.4;
  const arrowA = Math.min(fadeIn(tau, T_JUMP - 0.1, 0.3), 1 - smooth((tau - T_JUMP - 1.8) / 0.6));

  const diagramOn = free || levels > 0;
  const diagramA = free ? 1 : fadeIn(t, 0.05, 0.45);
  const infoOn = (free || info > 0) && (transition || fromN > 0);
  const infoA = free ? 1 : fadeIn(t, 0.15, 0.45);
  const markerY = levelY(from) + (levelY(to) - levelY(from)) * jump;
  const formula =
    eq >= 2 ? 'h\\nu = |E_n - E_k|' : eq >= 1 ? 'E_n = -13{,}6/n^2\\ \\text{эВ}' : null;
  const band = lam > 0 ? (lam < 380 ? '\\ (\\text{УФ})' : lam > 750 ? '\\ (\\text{ИК})' : '') : '';

  return (
    <Stage label="Атом водорода: орбиты, уровни энергии и фотоны">
      {[1, 2, 3, 4].map((n) => (
        <g key={n}>
          <circle cx={CX} cy={CY} r={orbitR(n)} fill="none" stroke={n === current ? C.ink2 : C.line} strokeWidth={n === current ? 2.5 : 2} strokeDasharray={n === current ? undefined : '5 5'} />
          <MathText x={CX} y={CY - orbitR(n) - 3} size={11} anchor="middle" color={C.muted} tex={`${n}`} />
        </g>
      ))}
      <circle cx={CX} cy={CY} r={4} fill={C.spark} stroke={C.ink} strokeWidth={2} />

      {photon && <polyline points={photon} fill="none" stroke={color} strokeWidth={3} strokeLinecap="round" strokeLinejoin="round" />}
      <circle cx={ex} cy={ey} r={5.5} fill={C.volt} stroke={C.ink} strokeWidth={2} />
      <line x1={ex - 2.6} x2={ex + 2.6} y1={ey} y2={ey} stroke={C.paper} strokeWidth={1.8} strokeLinecap="round" />

      {formula && (
        <g opacity={free ? 1 : fadeIn(t, 0.05, 0.4)}>
          <MathText halo x={12} y={22} size={15} tex={formula} />
        </g>
      )}

      {diagramOn && (
        <g opacity={diagramA}>
          <MathText x={LEVEL_X1} y={22} size={12} color={C.ink2} tex={"E,\\ \\text{эВ}"} />
          <line x1={LEVEL_X1} x2={LEVEL_X2} y1={Y_ZERO} y2={Y_ZERO} stroke={C.muted} strokeWidth={2} strokeDasharray="4 4" />
          <Label x={LEVEL_X1 - 6} y={Y_ZERO - 4} size={11} anchor="end" color={C.muted}>
            0
          </Label>
          {[1, 2, 3, 4].map((n) => (
            <g key={n}>
              <line x1={LEVEL_X1} x2={LEVEL_X2} y1={levelY(n)} y2={levelY(n)} stroke={C.ink} strokeWidth={3} strokeLinecap="round" />
              <MathText x={LEVEL_X1 - 6} y={labelY(n)} size={12} anchor="end" color={C.ink2} tex={`n_${n}`} />
              <Label x={LEVEL_X2 + 6} y={labelY(n)} size={11} color={C.ink2}>
                {num(energy(n), n === 1 ? 1 : 2)}
              </Label>
            </g>
          ))}
          <circle cx={LEVEL_X1 + 6} cy={markerY} r={5.5} fill={C.volt} stroke={C.ink} strokeWidth={1.8} />
          {arrowOn && (
            <g opacity={arrowA}>
              <Arrow x1={LEVEL_X1 + 20} y1={levelY(from)} x2={LEVEL_X1 + 20} y2={levelY(to)} color={color} width={3} />
            </g>
          )}
        </g>
      )}

      {infoOn && (
        <g opacity={infoA}>
          {transition ? (
            <>
              <circle cx={16} cy={268} r={6} fill={color} stroke={C.ink} strokeWidth={1.4} />
              <MathText x={28} y={272} size={14} tex={`h\\nu = ${num(eph, 2)}\\ \\text{эВ}`} />
              <MathText x={28} y={292} size={14} color={C.ink2} tex={`\\lambda = ${num(lam, 0)}\\ \\text{нм}${band}`} />
            </>
          ) : (
            <MathText x={14} y={292} size={14} color={C.ink2} tex={`E_${fromN} = ${num(energy(fromN), fromN === 1 ? 1 : 2)}\\ \\text{эВ}`} />
          )}
        </g>
      )}
    </Stage>
  );
}

const ON = { levels: 1, info: 1, eq: 2 };

export const bohr: Explainer = {
  id: 'xi-bohr',
  grade: 'XI',
  theme: 6,
  title: 'Квантовые постулаты Бора',
  initial: { n0: 3, n1: 2, ...ON },
  glossary: {
    n: { name: 'номер уровня; в формуле перехода — верхнего' },
    k: { name: 'номер нижнего уровня' },
    E: { name: 'энергия электрона на уровне', unit: 'эВ' },
    E_n: { name: 'энергия электрона на уровне n', unit: 'эВ' },
    E_k: { name: 'энергия электрона на уровне k', unit: 'эВ' },
    h: { name: 'постоянная Планка ≈ 4,14·10⁻¹⁵ эВ·с' },
    ν: { name: 'частота света фотона', unit: 'Гц' },
  },
  beats: [
    {
      chapter: 'явление',
      caption: 'Электрон в атоме водорода ходит только по разрешённым орбитам и на них энергию не теряет.',
      params: { n0: 2, n1: 2, levels: 0, info: 0, eq: 0 },
    },
    {
      chapter: 'явление',
      caption: 'Между орбитами ему находиться нельзя: других дорожек у атома просто нет.',
      params: { n0: 3, n1: 3, levels: 0, info: 0, eq: 0 },
    },
    {
      chapter: 'просто',
      caption: 'Энергия как полки. На каждой орбите своя, ближе к ядру полка ниже, между полками не постоять.',
      params: { n0: 2, n1: 2, levels: 1, info: 0, eq: 0 },
    },
    {
      chapter: 'просто',
      caption: 'Спрыгнул на нижнюю полку — отдал разницу фотону, как сдачу. Атом вспыхнул одним цветом.',
      params: { n0: 3, n1: 2, levels: 1, info: 1, eq: 0 },
    },
    {
      chapter: 'просто',
      caption: 'Подняться можно, только если фотон принёс ровно цену прыжка. Чуть не та энергия — атом его не берёт.',
      params: { n0: 2, n1: 4, levels: 1, info: 1, eq: 0 },
    },
    {
      chapter: 'формула',
      kind: 'formula',
      caption: 'Энергия уровня водорода зависит только от номера. Чем номер больше, тем она ближе к нулю.',
      formula: 'E_n = -\\frac{13{,}6\\ \\text{эВ}}{n^2}',
      hl: ['E_n', 'n'],
      params: { n0: 3, n1: 2, levels: 1, info: 1, eq: 1 },
    },
    {
      chapter: 'формула',
      kind: 'formula',
      caption: 'Энергия фотона равна разности двух уровней. Больше скачок — выше частота света.',
      formula: 'h\\nu = |E_n - E_k|',
      hl: ['h', 'ν'],
      params: { n0: 3, n1: 2, levels: 1, info: 1, eq: 2 },
    },
    {
      chapter: 'формула',
      kind: 'formula',
      caption: 'У водорода эту разность считают по номерам: n — верхний уровень, k — нижний.',
      formula: 'h\\nu = 13{,}6(\\frac{1}{k^2} - \\frac{1}{n^2})\\ \\text{эВ}',
      hl: ['k', 'n'],
      params: { n0: 4, n1: 2, levels: 1, info: 1, eq: 2 },
    },
    {
      chapter: 'пример',
      kind: 'example',
      caption: 'Электрон в водороде падает с третьего уровня на второй. Найдём энергию фотона и длину волны.',
      given: ['n = 3', 'k = 2'],
      steps: [
        'E_n = -\\frac{13{,}6}{n^2}\\ \\text{эВ}',
        'E_2 = -\\frac{13{,}6}{4} = -3{,}40\\ \\text{эВ}',
        'E_3 = -\\frac{13{,}6}{9} = -1{,}51\\ \\text{эВ}',
        'h\\nu = |E_3 - E_2| = |-1{,}51 - (-3{,}40)| = 1{,}89\\ \\text{эВ}',
        '\\lambda = \\frac{1240\\ \\text{эВ}\\cdot\\text{нм}}{1{,}89\\ \\text{эВ}} \\approx 656\\ \\text{нм}',
      ],
      params: { n0: 3, n1: 2, ...ON },
    },
    {
      chapter: 'главное',
      kind: 'summary',
      caption: 'Запомни квантовые постулаты Бора.',
      points: [
        'На разрешённой орбите электрон не излучает. Других орбит нет.',
        'У водорода $E_n = -13{,}6/n^2$ эВ: дальше от ядра энергия выше, уровни гуще.',
        'Фотон рождается или поглощается только при прыжке: $h\\nu = |E_n - E_k|$.',
        'Для водорода $h\\nu = 13{,}6(1/k^2 - 1/n^2)$ эВ, где $n$ — верхний уровень, а $k$ — нижний.',
      ],
      params: { n0: 3, n1: 2, ...ON },
    },
  ],
  quiz: [
    {
      q: 'Электрон перешёл с уровня $n = 2$ на уровень $n = 4$. Что сделал атом?',
      options: ['Излучил фотон', 'Поглотил фотон', 'Не обменялся энергией: орбита та же'],
      correct: 1,
      why: 'Уровень $n = 4$ выше по энергии, чем $n = 2$. Чтобы подняться, электрон забирает энергию пришедшего фотона.',
    },
    {
      q: 'У одного прыжка разность энергий больше, чем у другого. У какого фотона больше частота?',
      options: ['У прыжка с большей разностью энергий', 'У прыжка с меньшей разностью', 'Частоты равны, отличается только яркость'],
      correct: 0,
      why: 'Из $h\\nu = |E_n - E_k|$ частота тем больше, чем больше скачок энергии. Яркость на частоту не влияет.',
    },
    {
      q: 'Фотон унёс 1,89 эВ. Какой это переход в атоме водорода?',
      options: ['С $n = 3$ на $k = 2$', 'С $n = 2$ на $k = 1$: там разность больше 10 эВ', 'С любого уровня на любой другой'],
      correct: 0,
      why: '$E_2 = -3{,}40$ эВ, $E_3 = -1{,}51$ эВ, разность как раз $1{,}89$ эВ. До первого уровня скачок гораздо больше.',
    },
  ],
  controls: [
    { key: 'n0', label: 'Начальный уровень $n$', min: 1, max: 4, step: 1, digits: 0 },
    { key: 'n1', label: 'Конечный уровень $k$', min: 1, max: 4, step: 1, digits: 0 },
  ],
  Scene,
};
