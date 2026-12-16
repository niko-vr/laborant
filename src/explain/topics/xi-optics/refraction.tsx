import { C, fadeIn, Label, num, Stage } from '../../kit';
import { MathText } from '../../math';
import type { Explainer, SceneProps } from '../../types';
import { Chevron, DEG, Halo, type Pt } from './common';

const OX = 180;
const W2 = 180;
const OY = 150;
const TOP = 46;
const BOT = 250;
const LEN = 96;
const SPEED = 105;
const PAUSE = 0.7;

const fmt = (n: number) => n.toFixed(2).replace(/0$/, '').replace('.', ',');

const mediumName = (n: number) => {
  if (n < 1.02) return 'воздух';
  if (Math.abs(n - 1.33) < 0.02) return 'вода';
  if (Math.abs(n - 1.5) < 0.02) return 'стекло';
  if (Math.abs(n - 2.42) < 0.03) return 'алмаз';
  return '';
};

const tint = (n: number) => Math.max(0, Math.min(0.75, (n - 1) * 0.62));

const ON = { angles: 1, speed: 1, calc: 1, eq: 1 };

function Arc({ r, from, to, color, side }: { r: number; from: number; to: number; color: string; side: 'up' | 'down' }) {
  const pt = (a: number): Pt => (side === 'up' ? [OX - r * Math.sin(a), OY - r * Math.cos(a)] : [OX + r * Math.sin(a), OY + r * Math.cos(a)]);
  const [x1, y1] = pt(from);
  const [x2, y2] = pt(to);
  return <path d={`M${x1} ${y1} A${r} ${r} 0 0 0 ${x2} ${y2}`} fill="none" stroke={color} strokeWidth={2.6} strokeLinecap="round" />;
}

function Scene({ params, t, beat }: SceneProps) {
  const free = beat === null;
  const alpha = params.alpha * DEG;
  const n1 = params.n1;
  const n2 = params.n2;
  const s2 = (n1 * Math.sin(alpha)) / n2;
  const tir = s2 > 1;
  const beta = tir ? Math.PI / 2 : Math.asin(Math.min(1, s2));

  const src: Pt = [OX - LEN * Math.sin(alpha), OY - LEN * Math.cos(alpha)];
  const refr: Pt = [OX + LEN * Math.sin(beta), OY + LEN * Math.cos(beta)];
  const refl: Pt = [OX + LEN * Math.sin(alpha), OY - LEN * Math.cos(alpha)];

  const showSpeed = free || params.speed > 0;
  const showCalc = free || params.calc > 0;
  const showEq = free || params.eq > 0;
  const showAngles = (free || params.angles > 0) && params.alpha > 1.5;

  const T1 = (LEN * n1) / SPEED;
  const T2 = (LEN * n2) / SPEED;
  const T1r = (LEN * n1) / SPEED;
  const cycle = T1 + (tir ? T1r : T2) + PAUSE;
  const dot = (age: number): { pos: Pt; a: number } | null => {
    const u = (((t - age) % cycle) + cycle) % cycle;
    if (u < T1) {
      const k = u / T1;
      return { pos: [src[0] + (OX - src[0]) * k, src[1] + (OY - src[1]) * k], a: 1 };
    }
    if (u < T1 + (tir ? T1r : T2)) {
      const k = (u - T1) / (tir ? T1r : T2);
      const end = tir ? refl : refr;
      return { pos: [OX + (end[0] - OX) * k, OY + (end[1] - OY) * k], a: 1 };
    }
    return null;
  };

  const angle = (a: number) => (a / DEG).toFixed(1).replace('.', ',');
  const outer = (a: number) => Math.min(a + 0.5, 1.15);

  const nameTop = mediumName(n1);
  const nameBot = mediumName(n2);

  return (
    <Stage label="Преломление света на границе двух сред">
      <rect x={6} y={TOP} width={348} height={OY - TOP} fill={C.water} fillOpacity={tint(n1)} />
      <rect x={6} y={OY} width={348} height={BOT - OY} fill={C.water} fillOpacity={tint(n2)} />
      <rect x={6} y={TOP} width={348} height={BOT - TOP} fill="none" stroke={C.line} strokeWidth={2} rx={6} />
      <line x1={6} y1={OY} x2={354} y2={OY} stroke={C.ink2} strokeWidth={2} />
      <line x1={OX} y1={TOP + 4} x2={OX} y2={BOT - 4} stroke={C.ink2} strokeWidth={1.6} strokeDasharray="6 5" />
      <Halo x={OX + 6} y={TOP + 16} size={11} weight={700} color={C.ink2}>
        нормаль
      </Halo>

      <MathText x={348} y={TOP + 20} anchor="end" size={14} tex={`n_1 = ${fmt(n1)}`} />
      {nameTop && (
        <Label x={348} y={TOP + 36} size={12} color={C.ink2} anchor="end" weight={700}>
          {nameTop}
        </Label>
      )}
      <MathText x={348} y={BOT - 24} anchor="end" size={14} tex={`n_2 = ${fmt(n2)}`} />
      {nameBot && (
        <Label x={348} y={BOT - 8} size={12} color={C.ink2} anchor="end" weight={700}>
          {nameBot}
        </Label>
      )}
      {showSpeed && (
        <g opacity={free ? 1 : fadeIn(t, 0.2, 0.6)}>
          <MathText x={14} y={TOP + 20} size={12} color={C.ink2} tex={`v_1 = ${num(3 / n1, 2)} \\cdot 10^8\\ м/с`} />
          <MathText x={14} y={BOT - 8} size={12} color={C.ink2} tex={`v_2 = ${num(3 / n2, 2)} \\cdot 10^8\\ м/с`} />
        </g>
      )}

      {tir && (
        <g>
          <line x1={OX} y1={OY} x2={refl[0]} y2={refl[1]} stroke={C.spark} strokeWidth={3.2} strokeLinecap="round" />
          <Chevron a={[OX, OY]} b={refl} color={C.spark} />
        </g>
      )}
      {!tir && params.alpha > 0.5 && <line x1={OX} y1={OY} x2={refl[0]} y2={refl[1]} stroke={C.spark} strokeWidth={2} strokeLinecap="round" strokeDasharray="2 6" opacity={0.55} />}
      {!tir && (
        <g>
          <line x1={OX} y1={OY} x2={refr[0]} y2={refr[1]} stroke={C.spark} strokeWidth={3.2} strokeLinecap="round" />
          <Chevron a={[OX, OY]} b={refr} color={C.spark} />
        </g>
      )}
      <line x1={src[0]} y1={src[1]} x2={OX} y2={OY} stroke={C.spark} strokeWidth={3.2} strokeLinecap="round" />
      <Chevron a={src} b={[OX, OY]} color={C.spark} />
      <circle cx={OX} cy={OY} r={4} fill={C.ink} />

      {[0.22, 0.14, 0.07, 0].map((age, i) => {
        const d = dot(age);
        if (!d) return null;
        return <circle key={i} cx={d.pos[0]} cy={d.pos[1]} r={i === 3 ? 6.2 : 3 + i} fill={C.lamp} stroke={i === 3 ? C.ink : 'none'} strokeWidth={1.8} opacity={i === 3 ? 1 : 0.28 + i * 0.12} />;
      })}

      {showAngles && (
        <g opacity={free ? 1 : fadeIn(t, 0.15, 0.5)}>
          <Arc r={40} from={0} to={alpha} color={C.volt} side="up" />
          <MathText x={OX - 62 * Math.sin(outer(alpha))} y={OY - 62 * Math.cos(outer(alpha)) + 4} anchor="end" size={14} color={C.volt} tex={`\\alpha = ${angle(alpha)}°`} />
          {!tir && (
            <>
              <Arc r={40} from={0} to={beta} color={C.violet} side="down" />
              <MathText x={OX + 58 * Math.sin(outer(beta))} y={OY + 58 * Math.cos(outer(beta)) + 6} size={14} color={C.violet} tex={`\\beta = ${angle(beta)}°`} />
            </>
          )}
        </g>
      )}

      {showEq && (
        <g opacity={free ? 1 : fadeIn(t, 0.2, 0.6)}>
          <MathText halo x={12} y={21} size={15} tex={'n_1 \\sin(\\alpha) = n_2 \\sin(\\beta)'} />
        </g>
      )}
      {showCalc && (
        <g opacity={free ? 1 : fadeIn(t, 0.2, 0.6)}>
          {tir ? (
            <Label x={W2} y={282} size={13} color={C.spark} anchor="middle">
              преломление невозможно — луч полностью отражается
            </Label>
          ) : (
            <>
              <MathText x={W2} y={268} anchor="middle" size={13} color={C.volt} tex={`${fmt(n1)} \\sin(${angle(alpha)}°) = ${num(n1 * Math.sin(alpha), 3)}`} />
              <MathText x={W2} y={285} anchor="middle" size={13} color={C.violet} tex={`${fmt(n2)} \\sin(${angle(beta)}°) = ${num(n2 * Math.sin(beta), 3)}`} />
            </>
          )}
        </g>
      )}
      <Label x={348} y={21} size={13} color={C.ink2} anchor="end">
        {!tir && params.alpha > 1.5 ? (beta < alpha - 0.002 ? 'β < α' : beta > alpha + 0.002 ? 'β > α' : 'β = α') : ''}
      </Label>
    </Stage>
  );
}

export const refraction: Explainer = {
  id: 'xi-refraction',
  grade: 'XI',
  theme: 3,
  title: 'Закон преломления света',
  initial: { alpha: 40, n1: 1, n2: 1.5, ...ON },
  glossary: {
    n_1: { name: 'показатель преломления верхней среды' },
    n_2: { name: 'показатель преломления нижней среды' },
    v_1: { name: 'скорость света в верхней среде', unit: 'м/с' },
    v_2: { name: 'скорость света в нижней среде', unit: 'м/с' },
    c: { name: 'скорость света в вакууме', unit: 'м/с' },
  },
  beats: [
    {
      chapter: 'явление',
      caption: 'Луч падает на границу двух сред. В воздухе он идёт прямо — пока не встретит стекло.',
      params: { alpha: 0, n1: 1, n2: 1.5, angles: 0, speed: 0, calc: 0, eq: 0 },
    },
    {
      chapter: 'явление',
      caption: 'Под углом луч в стекле поворачивает к нормали: угол преломления β меньше угла падения α.',
      params: { alpha: 40, n1: 1, n2: 1.5, angles: 0, speed: 0, calc: 0, eq: 0 },
    },
    {
      chapter: 'просто',
      caption: 'В стекле свет идёт медленнее, чем в воздухе — как бегун по глубокому песку: дорога «тянет» к нормали.',
      params: { alpha: 40, n1: 1, n2: 1.5, angles: 0, speed: 1, calc: 0, eq: 0 },
    },
    {
      chapter: 'просто',
      caption: 'Скорость в среде: $v = c/n$. Чем больше $n$, тем медленнее свет — и тем сильнее поворот на границе.',
      say: 'Скорость в среде: v равно c делить на n. Чем больше n, тем медленнее свет — и тем сильнее поворот на границе.',
      params: { alpha: 40, n1: 1, n2: 1.5, angles: 1, speed: 1, calc: 0, eq: 0 },
    },
    {
      chapter: 'просто',
      caption: 'Из оптически более плотной среды в менее плотную луч, наоборот, уходит от нормали — β больше α.',
      params: { alpha: 25, n1: 1.5, n2: 1, angles: 1, speed: 1, calc: 0, eq: 0 },
    },
    {
      chapter: 'формула',
      kind: 'formula',
      caption: 'Закон преломления: отношение синусов углов равно отношению показателей преломления.',
      formula: 'n_1 \\sin(\\alpha) = n_2 \\sin(\\beta)',
      hl: ['n_1', 'n_2', 'α', 'β'],
      params: { alpha: 40, n1: 1, n2: 1.5, ...ON },
    },
    {
      chapter: 'формула',
      kind: 'formula',
      caption: 'Показатель преломления показывает, во сколько раз свет медленнее в среде, чем в вакууме.',
      formula: 'n = \\frac{c}{v}',
      hl: ['n', 'c', 'v'],
      params: { alpha: 40, n1: 1, n2: 1.5, ...ON },
    },
    {
      chapter: 'пример',
      kind: 'example',
      caption: 'Свет из воздуха ($n_1 = 1$) падает на стекло ($n_2 = 1{,}5$) под углом $\\alpha = 30°$. Найдём $\\beta$.',
      say: 'Свет из воздуха падает на стекло под углом тридцать градусов. Найдём угол преломления бета.',
      given: ['n_1 = 1', 'n_2 = 1{,}5', '\\alpha = 30°', '\\sin(30°) = 0{,}5'],
      steps: [
        'n_1 \\sin(\\alpha) = n_2 \\sin(\\beta)',
        '\\sin(\\beta) = \\frac{n_1}{n_2} \\sin(\\alpha) = \\frac{1}{1{,}5} \\cdot 0{,}5 = 0{,}333',
        '\\sin(\\beta) = 0{,}333 \\to \\beta \\approx 19{,}5°',
      ],
      params: { alpha: 30, n1: 1, n2: 1.5, ...ON },
    },
    {
      chapter: 'главное',
      kind: 'summary',
      caption: 'Запомни про преломление.',
      points: [
        'На границе двух сред часть света преломляется, часть отражается.',
        'В более «плотной» среде (больше $n$) свет замедляется: $v = c/n$.',
        'Закон: $n_1 \\sin(\\alpha) = n_2 \\sin(\\beta)$. Углы отсчитывают от нормали к границе.',
        'Из стекла в воздух луч отклоняется от нормали; при большом $\\alpha$ возможно полное отражение.',
      ],
      params: { alpha: 40, n1: 1, n2: 2, ...ON },
    },
  ],
  quiz: [
    {
      q: 'Свет переходит из воздуха в стекло ($n_2 > n_1$). Как меняется угол преломления?',
      options: ['β больше α', 'β меньше α', 'β всегда равен α'],
      correct: 1,
      why: 'В стекле свет медленнее, луч поворачивает к нормали: $\\sin(\\beta) = (n_1/n_2)\\sin(\\alpha)$, а $n_2 > n_1$.',
    },
    {
      q: 'Показатель преломления стекла $n = 1{,}5$. Во сколько раз в стекле медленнее свет, чем в вакууме?',
      options: ['В 1,5 раза', 'В 0,67 раза', 'В 2,25 раза'],
      correct: 0,
      why: 'По определению $n = c/v$, значит $v = c/n$ — скорость в $1{,}5$ раза меньше.',
    },
    {
      q: '$n_1 = 1$, $n_2 = 1{,}33$, $\\alpha = 60°$. Что верно про $\\sin(\\beta)$?',
      options: ['$\\sin(\\beta) = 0{,}65$ — преломление есть', '$\\sin(\\beta) > 1$ — преломлённого луча нет', '$\\sin(\\beta) = 0$'],
      correct: 1,
      why: '$\\sin(\\beta) = (n_1/n_2)\\sin(60°) \\approx 0{,}65 > 1$ невозможно — остаётся только отражение в первой среде.',
    },
  ],
  controls: [
    { key: 'alpha', label: 'Угол падения α', min: 0, max: 85, step: 1, unit: '°', digits: 0 },
    { key: 'n1', label: 'Показатель преломления n₁', min: 1, max: 2.4, step: 0.05, digits: 2 },
    { key: 'n2', label: 'Показатель преломления n₂', min: 1, max: 2.4, step: 0.05, digits: 2 },
  ],
  Scene,
};