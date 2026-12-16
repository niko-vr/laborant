import { C, fadeIn, Label, num, Stage } from '../../kit';
import { MathText } from '../../math';
import type { Explainer, SceneProps } from '../../types';
import { Chevron, n1 as fmt, wavelengthColor, type Pt } from './common';

const PANEL = { x: 6, y: 46, w: 348, h: 204 };
const AY = 148;
const GX = 130;
const SX = 300;
const L = SX - GX;
const MAX_OFF = 98;
const W2 = 180;
const WEIGHT = [1, 0.9, 0.7, 0.52, 0.4, 0.3];

const WHITE_ORDERS = [-2, -1, 1, 2];
const WHITE_LAMS = Array.from({ length: 13 }, (_, i) => 400 + i * 25);
const sinOf = (k: number, lam: number, d: number) => (k * lam) / (d * 1000);
const offsetOf = (k: number, lam: number, d: number) => {
  const s = sinOf(k, lam, d);
  if (Math.abs(s) >= 1) return null;
  return L * (s / Math.sqrt(1 - s * s));
};

const ON = { inset: 1, labels: 1, hint: 1, eq: 1 };

function Spot({ y, color, w = 1 }: { y: number; color: string; w?: number }) {
  return (
    <g>
      <ellipse cx={SX + 6} cy={y} rx={13} ry={11} fill={color} opacity={0.2 * w} />
      <ellipse cx={SX + 6} cy={y} rx={9} ry={7.5} fill={color} opacity={0.45 * w} />
      <ellipse cx={SX + 6} cy={y} rx={5.5} ry={4.5} fill={color} opacity={0.95 * w} />
      <ellipse cx={SX + 6} cy={y} rx={2.6} ry={2} fill={C.paper} opacity={0.7 * w} />
    </g>
  );
}

function Scene({ params, t, beat }: SceneProps) {
  const free = beat === null;
  const { lam, d, white } = params;
  const color = wavelengthColor(lam);
  const mono = 1 - white;
  const orders = [-5, -4, -3, -2, -1, 0, 1, 2, 3, 4, 5];

  const showInset = (free || params.inset > 0) && white < 0.5;
  const showLabels = free || params.labels > 0;
  const showHint = free || params.hint > 0;
  const showEq = free || params.eq > 0;

  const s1 = sinOf(1, lam, d);
  const phi1 = Math.asin(s1);
  const inset = { x: 12, y: 51, w: 106, h: 90 };
  const di = 46;
  const S1: Pt = [30, 68];
  const S2: Pt = [30, 68 + di];
  const ux = Math.cos(phi1);
  const uy = -Math.sin(phi1);
  const delta = di * Math.sin(phi1);
  const Q: Pt = [S2[0] + delta * ux, S2[1] + delta * uy];
  const rl = 66;

  const yAt = (k: number, lm: number) => {
    const o = offsetOf(k, lm, d);
    return o === null ? null : AY - o;
  };

  const fanRay = (k: number, lm: number, key: string, width: number, opacity: number, col: string) => {
    const o = offsetOf(k, lm, d);
    if (o === null) return null;
    return <line key={key} x1={GX} y1={AY} x2={SX} y2={AY - o} stroke={col} strokeWidth={width} strokeLinecap="round" opacity={opacity} />;
  };

  const spotsMono = orders
    .map((k) => {
      const o = offsetOf(k, lam, d);
      if (o === null || Math.abs(o) > MAX_OFF) return null;
      const w = WEIGHT[Math.abs(k)] ?? 0.3;
      return { k, y: AY - o, w };
    })
    .filter((v): v is { k: number; y: number; w: number } => v !== null);

  const labelList: { k: number; y: number }[] =
    white > 0.5
      ? [-2, -1, 0, 1, 2]
          .map((k) => ({ k, y: k === 0 ? AY : yAt(k, 550) }))
          .filter((v): v is { k: number; y: number } => v.y !== null && Math.abs(v.y - AY) <= MAX_OFF)
      : spotsMono.map((s) => ({ k: s.k, y: s.y }));

  const N = 1000 / d;

  return (
    <Stage label="Дифракционная решётка: максимумы на экране">
      <defs>
        <clipPath id="grat-clip">
          <rect x={PANEL.x} y={PANEL.y} width={SX - PANEL.x} height={PANEL.h} />
        </clipPath>
      </defs>

      <rect x={PANEL.x} y={PANEL.y} width={PANEL.w} height={PANEL.h} rx={10} fill={C.ink} />
      <rect x={SX} y={PANEL.y + 4} width={12} height={PANEL.h - 8} rx={3} fill={C.ink2} />
      <Label x={SX + 6} y={PANEL.y + PANEL.h + 14} size={12} color={C.ink2} anchor="middle" weight={700}>
        экран
      </Label>

      <g clipPath="url(#grat-clip)">
        <line x1={10} y1={AY} x2={GX} y2={AY} stroke={white > 0.5 ? C.paper : color} strokeWidth={3.4} strokeLinecap="round" opacity={mono + white * 0.9} />
        {mono > 0 && (
          <g opacity={mono}>
            {orders.map((k) => fanRay(k, lam, `m${k}`, k === 0 ? 3.4 : 2.8, 0.9 * (WEIGHT[Math.abs(k)] ?? 0.3) + 0.1, color))}
          </g>
        )}
        {white > 0 && (
          <g opacity={white}>
            <line x1={GX} y1={AY} x2={SX} y2={AY} stroke={C.paper} strokeWidth={3.4} strokeLinecap="round" />
            {WHITE_ORDERS.map((k) =>
              WHITE_LAMS.slice(0, -1).map((lm, i) => {
                const a = yAt(k, lm);
                const b = yAt(k, WHITE_LAMS[i + 1]);
                if (a === null || b === null) return null;
                return <path key={`${k}-${lm}`} d={`M${GX} ${AY} L${SX} ${a} L${SX} ${b} Z`} fill={wavelengthColor(lm + 12)} opacity={0.3 * (WEIGHT[Math.abs(k)] ?? 0.3) + 0.4} />;
              }),
            )}
          </g>
        )}
      </g>

      <g>
        <line x1={GX} y1={PANEL.y + 40} x2={GX} y2={PANEL.y + PANEL.h - 40} stroke={C.paper} strokeWidth={6} strokeDasharray="9 6" strokeLinecap="butt" opacity={0.95} />
        <Label x={GX} y={PANEL.y + PANEL.h + 15} size={12} color={C.ink2} anchor="middle" weight={700}>
          решётка
        </Label>
      </g>

      <Chevron a={[10, AY]} b={[GX, AY]} at={0.45} color={white > 0.5 ? C.paper : color} size={8} />

      {mono > 0.01 && spotsMono.map((s) => (
        <g key={s.k} opacity={mono}>
          <Spot y={s.y} color={color} w={s.w} />
        </g>
      ))}
      {white > 0.01 && (
        <g opacity={white}>
          <Spot y={AY} color={C.paper} w={1} />
          {WHITE_ORDERS.map((k) =>
            WHITE_LAMS.slice(0, -1).map((lm, i) => {
              const a = yAt(k, lm);
              const b = yAt(k, WHITE_LAMS[i + 1]);
              if (a === null || b === null) return null;
              const top = Math.max(Math.min(a, b), AY - MAX_OFF);
              const bot = Math.min(Math.max(a, b), AY + MAX_OFF);
              if (bot <= top) return null;
              return <rect key={`${k}-${lm}`} x={SX + 1} y={top} width={10} height={bot - top + 0.6} fill={wavelengthColor(lm + 12)} opacity={0.35 + 0.65 * (WEIGHT[Math.abs(k)] ?? 0.3)} />;
            }),
          )}
        </g>
      )}

      {showLabels &&
        labelList.map(({ k, y }) => (
          <MathText key={k} x={SX + 20} y={y + 4} size={12} color={C.paper} weight={800} tex={`k = ${k < 0 ? '−' : ''}${Math.abs(k)}`} />
        ))}

      {showInset && (
        <g opacity={free ? 1 : fadeIn(t, 0.2, 0.6)}>
          <rect x={inset.x} y={inset.y} width={inset.w} height={inset.h} rx={8} fill="none" stroke={C.muted} strokeWidth={1.4} />
          <line x1={S2[0]} y1={S2[1]} x2={S2[0] + rl + 6} y2={S2[1]} stroke={C.muted} strokeWidth={1.2} strokeDasharray="3 4" />
          <line x1={S1[0]} y1={S1[1]} x2={S1[0] + rl * ux} y2={S1[1] + rl * uy} stroke={color} strokeWidth={2.6} strokeLinecap="round" />
          <line x1={S2[0]} y1={S2[1]} x2={S2[0] + (rl + 6) * ux} y2={S2[1] + (rl + 6) * uy} stroke={color} strokeWidth={2.6} strokeLinecap="round" />
          <line x1={S1[0]} y1={S1[1]} x2={Q[0]} y2={Q[1]} stroke={C.paper} strokeWidth={1.4} strokeDasharray="3 3" />
          <line x1={S2[0]} y1={S2[1]} x2={Q[0]} y2={Q[1]} stroke={C.spark} strokeWidth={5} strokeLinecap="round" />
          <circle cx={S1[0]} cy={S1[1]} r={3.6} fill={C.paper} />
          <circle cx={S2[0]} cy={S2[1]} r={3.6} fill={C.paper} />
          <line x1={S1[0] - 10} y1={S1[1]} x2={S1[0] - 10} y2={S2[1]} stroke={C.lamp} strokeWidth={1.8} strokeLinecap="round" />
          <MathText x={S1[0] - 16} y={(S1[1] + S2[1]) / 2 + 4} anchor="end" size={12} color={C.lamp} tex="d" />
          <MathText x={(S2[0] + Q[0]) / 2} y={S2[1] + 16} anchor="middle" size={13} color={C.spark} tex={'\\Delta'} />
          <path d={`M${S2[0] + 24} ${S2[1]} A24 24 0 0 0 ${S2[0] + 24 * ux} ${S2[1] + 24 * uy}`} fill="none" stroke={C.paper} strokeWidth={1.8} />
          <MathText x={S2[0] + 36} y={S2[1] - 12} size={12} color={C.paper} tex={'\\varphi'} />
          <MathText x={inset.x + inset.w / 2} y={inset.y + inset.h - 4} anchor="middle" size={11.5} color={C.paper} tex={'\\Delta = d \\sin(\\varphi)'} />
        </g>
      )}

      {showEq && <MathText halo x={12} y={21} size={15} tex={'d \\sin(\\varphi) = k \\lambda'} />}
      {showHint && (
        <g opacity={free ? 1 : fadeIn(t, 0.2, 0.6)}>
          <Label x={12} y={38} size={12.5} color={C.ink2} weight={700}>
            {white > 0.5 ? 'у каждой λ свой угол — получается спектр' : `первый максимум: sin φ₁ = λ/d = ${num(s1, 3)}`}
          </Label>
        </g>
      )}
      <Label x={348} y={21} size={14} color={white > 0.5 ? C.ink2 : C.ink} anchor="end">
        {white > 0.5 ? 'белый свет' : `λ = ${Math.round(lam)} нм`}
      </Label>

      <Label x={W2} y={287} size={13} color={C.ink2} anchor="middle" weight={800}>
        {`d = ${fmt(d)} мкм · ${Math.round(N)} штрихов на 1 мм`}
      </Label>
    </Stage>
  );
}

export const grating: Explainer = {
  id: 'xi-grating',
  grade: 'XI',
  theme: 3,
  title: 'Дифракционная решетка',
  initial: { lam: 550, d: 2.5, white: 0, ...ON },
  glossary: {
    d: { name: 'период решётки — расстояние между соседними штрихами', unit: 'м' },
    k: { name: 'порядок дифракционного максимума (целое число)' },
    φ: { name: 'угол между дифрагированным лучом и нормали к решётке', unit: '°' },
    N: { name: 'число штрихов на единицу длины', unit: 'мм⁻¹' },
  },
  beats: [
    {
      chapter: 'явление',
      caption: 'Пучок света проходит дифракционную решётку — на экране появляется ряд ярких пятен, а не одно.',
      params: { lam: 550, d: 2.5, white: 0, inset: 0, labels: 0, hint: 0, eq: 0 },
    },
    {
      chapter: 'явление',
      caption: 'Белый свет расщепляется: у каждой длины волны свой угол — виден спектр, как у призмы.',
      params: { lam: 550, d: 2.5, white: 1, inset: 0, labels: 1, hint: 0, eq: 0 },
    },
    {
      chapter: 'просто',
      caption: 'Решётка — много параллельных щелей. Волны от соседних щелей приходят на экран с разностью хода Δ.',
      params: { lam: 550, d: 2.5, white: 0, inset: 1, labels: 0, hint: 0, eq: 0 },
    },
    {
      chapter: 'просто',
      caption: 'Яркий максимум там, где Δ кратна λ — как при интерференции: волны складываются в фазе.',
      params: { lam: 550, d: 2.5, white: 0, inset: 1, labels: 1, hint: 0, eq: 1 },
    },
    {
      chapter: 'просто',
      caption: 'Короче волна — меньше угол φ: синий максимум ближе к центру, красный — дальше.',
      params: { lam: 650, d: 2.5, white: 0, inset: 1, labels: 1, hint: 1, eq: 1 },
    },
    {
      chapter: 'формула',
      kind: 'formula',
      caption: 'Условие дифракционного максимума связывает период решётки, угол и длину волны.',
      formula: 'd \\sin(\\varphi) = k \\lambda',
      hl: ['d', 'φ', 'k', 'λ'],
      params: { lam: 550, d: 2.5, white: 0, ...ON },
    },
    {
      chapter: 'формула',
      kind: 'formula',
      caption: 'Разность хода двух соседних щелей при угле φ.',
      formula: '\\Delta = d \\sin(\\varphi)',
      hl: ['Δ', 'd', 'φ'],
      params: { lam: 550, d: 2.5, white: 0, ...ON },
    },
    {
      chapter: 'пример',
      kind: 'example',
      caption: 'Решётка с $d = 2{,}0$ мкм, свет $\\lambda = 500$ нм. Найдём угол первого максимума ($k = 1$).',
      say: 'Решётка с периодом два микрометра, свет пятьсот нанометров. Найдём угол первого максимума.',
      given: ['d = 2{,}0\\ мкм = 2 \\cdot 10^{-6}\\ м', '\\lambda = 500\\ нм = 5 \\cdot 10^{-7}\\ м', 'k = 1'],
      steps: [
        'd \\sin(\\varphi) = k \\lambda',
        '\\sin(\\varphi) = \\frac{k \\lambda}{d} = \\frac{5 \\cdot 10^{-7}}{2 \\cdot 10^{-6}} = 0{,}25',
        '\\sin(\\varphi) = 0{,}25 \\to \\varphi \\approx 14{,}5°',
      ],
      params: { lam: 500, d: 2, white: 0, ...ON },
    },
    {
      chapter: 'главное',
      kind: 'summary',
      caption: 'Главное о дифракционной решётке.',
      points: [
        'Много щелей даёт узкие и яркие максимумы: $d \\sin(\\varphi) = k \\lambda$.',
        'Чем меньше $\\lambda$, тем ближе к центру ($k = 0$) лежит максимум.',
        'Белый свет раскладывается в спектр — у каждой $\\lambda$ свой $\\varphi$.',
        'Порядок $k$ — целое; $|k|$ больше — максимумы слабее и дальше от центра.',
      ],
      params: { lam: 550, d: 2.5, white: 1, ...ON },
    },
  ],
  quiz: [
    {
      q: 'При увеличении длины волны λ (при том же d и k) sin φ…',
      options: ['Увеличивается', 'Уменьшается', 'Не меняется'],
      correct: 0,
      why: 'Из $d\\sin(\\varphi) = k\\lambda$ при том же $k$ и $d$: больше $\\lambda$ — больше $\\sin(\\varphi)$, угол крупнее.',
    },
    {
      q: 'Зачем в спектральном приборе используют решётку вместо двух щелей?',
      options: ['Решётка даёт более узкие и яркие линии спектра', 'Решётка не даёт интерференции', 'Две щели нельзя осветить'],
      correct: 0,
      why: 'Много щелей усиливает полезный максимум и «режет» фон — спектральные линии чётче.',
    },
    {
      q: '$d = 2{,}0$ мкм, $\\lambda = 500$ нм, $k = 1$. Чему равен $\\sin(\\varphi)$?',
      options: ['0,25', '0,5', '2'],
      correct: 0,
      why: '$\\sin(\\varphi) = k\\lambda/d = 5 \\cdot 10^{-7} / (2 \\cdot 10^{-6}) = 0{,}25$.',
    },
  ],
  controls: [
    { key: 'lam', label: 'Длина волны λ', min: 400, max: 700, step: 5, unit: 'нм', digits: 0 },
    { key: 'd', label: 'Период решётки d', min: 1.5, max: 5, step: 0.1, unit: 'мкм', digits: 1 },
    { key: 'white', label: 'Белый свет: 0 — нет, 1 — да', min: 0, max: 1, step: 1, digits: 0 },
  ],
  Scene,
};