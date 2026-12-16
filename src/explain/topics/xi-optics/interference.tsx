import type { PointerEvent } from 'react';
import { C, fadeIn, Label, num, Stage } from '../../kit';
import { MathText } from '../../math';
import type { Explainer, SceneProps } from '../../types';
import { Halo, n1 as fmt, svgPoint, wavelengthColor, type Pt } from './common';

const PANEL = { x: 6, y: 46, w: 348, h: 204 };
const AY = 148;
const SLX = 50;
const SCX = 296;
const PX = 40;
const WAVE_SPEED = 34;
const SCREEN_HALF = 98;
const W2 = 180;

const ON = { curves: 1, screen: 1, probe: 1, formula: 1 };

const pathDiff = (yPx: number, dPx: number) => {
  const h = dPx / 2;
  const r1 = Math.hypot(SCX - SLX, yPx + h);
  const r2 = Math.hypot(SCX - SLX, yPx - h);
  return { r1, r2, delta: r2 - r1 };
};

/** Положение на экране (мкм), где Δ = m·λ, для заданных λ и d. */
export function yForDelta(m: number, lamNm: number, dUm: number) {
  const lam = (lamNm / 1000) * PX;
  const dPx = dUm * PX;
  let lo = -SCREEN_HALF * 3;
  let hi = SCREEN_HALF * 3;
  for (let i = 0; i < 60; i += 1) {
    const mid = (lo + hi) / 2;
    if (pathDiff(mid, dPx).delta > m * lam) lo = mid;
    else hi = mid;
  }
  return -((lo + hi) / 2) / PX;
}

function hyperbola(delta: number, dPx: number): Pt[] {
  const h = dPx / 2;
  const pts: Pt[] = [];
  for (let i = 0; i <= 28; i += 1) {
    const x = SLX + 3 + ((SCX - SLX - 3) * i) / 28;
    let lo = -600;
    let hi = 600;
    for (let j = 0; j < 40; j += 1) {
      const mid = (lo + hi) / 2;
      const r1 = Math.hypot(x - SLX, mid + h);
      const r2 = Math.hypot(x - SLX, mid - h);
      if (r2 - r1 > delta) lo = mid;
      else hi = mid;
    }
    pts.push([x, AY + (lo + hi) / 2]);
  }
  return pts;
}

function Scene({ params, t, beat, setParam }: SceneProps) {
  const free = beat === null;
  const lamPx = (params.lam / 1000) * PX;
  const dPx = params.d * PX;
  const color = wavelengthColor(params.lam);
  const S1: Pt = [SLX, AY - dPx / 2];
  const S2: Pt = [SLX, AY + dPx / 2];

  const showCurves = free || params.curves > 0;
  const showScreen = free || params.screen > 0;
  const showProbe = free || params.probe > 0;
  const showFormula = free || params.formula > 0;

  const py = AY - params.y * PX;
  const P: Pt = [SCX, py];
  const { r1, r2, delta } = pathDiff(py - AY, dPx);
  const m = delta / lamPx;
  const nearest = Math.round(m);
  const nearestHalf = Math.floor(m) + 0.5;
  const kind = Math.abs(m - nearest) < 0.06 ? 'max' : Math.abs(m - nearestHalf) < 0.06 ? 'min' : 'mid';

  const shift = (((WAVE_SPEED * t) % lamPx) + lamPx) % lamPx;
  const rings: number[] = [];
  for (let j = 0; j * lamPx + shift < SCX - SLX + 40; j += 1) rings.push(j * lamPx + shift);

  const kMax = Math.floor(dPx / lamPx);
  const anti: { k: number; pts: Pt[] }[] = [];
  const node: { k: number; pts: Pt[] }[] = [];
  if (showCurves) {
    for (let k = -kMax; k <= kMax; k += 1) anti.push({ k, pts: hyperbola(k * lamPx, dPx) });
    for (let k = -kMax; k < kMax; k += 1) node.push({ k, pts: hyperbola((k + 0.5) * lamPx, dPx) });
  }

  const strips: { y: number; i: number }[] = [];
  const profile: Pt[] = [];
  for (let y = -SCREEN_HALF; y <= SCREEN_HALF; y += 3) {
    const dl = pathDiff(y, dPx).delta;
    const I = Math.cos((Math.PI * dl) / lamPx) ** 2;
    strips.push({ y: AY + y, i: I });
    profile.push([SCX + 20 + I * 32, AY + y]);
  }
  const Pint = Math.cos((Math.PI * delta) / lamPx) ** 2;

  const drag = (e: PointerEvent<SVGElement>) => {
    if (!free || (e.type === 'pointermove' && e.buttons === 0)) return;
    const [, y] = svgPoint(e);
    const v = Math.max(-SCREEN_HALF, Math.min(SCREEN_HALF, AY - y)) / PX;
    setParam('y', Math.round(v * 20) / 20);
  };

  const poly = (pts: Pt[]) => pts.map((q) => q.join(',')).join(' ');
  const mid = (a: Pt, b: Pt): Pt => [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2];
  const Q: Pt = [P[0] + ((S2[0] - P[0]) * r1) / r2, P[1] + ((S2[1] - P[1]) * r1) / r2];
  const sgn = delta >= 0 ? 1 : -1;
  const longSrc = sgn >= 0 ? S2 : S1;
  const Q2: Pt = sgn >= 0 ? Q : [P[0] + ((S1[0] - P[0]) * r2) / r1, P[1] + ((S1[1] - P[1]) * r2) / r1];

  return (
    <Stage label="Интерференция света от двух щелей">
      <defs>
        <clipPath id="intf-clip">
          <rect x={SLX + 1} y={PANEL.y} width={SCX - SLX - 1} height={PANEL.h} />
        </clipPath>
      </defs>
      <rect x={PANEL.x} y={PANEL.y} width={PANEL.w} height={PANEL.h} rx={10} fill={C.ink} />

      <g clipPath="url(#intf-clip)">
        {[S1, S2].map((S, si) =>
          rings.map((r, i) => (
            <circle key={`${si}-${i}`} cx={S[0]} cy={S[1]} r={r} fill="none" stroke={color} strokeWidth={2} opacity={Math.max(0.08, 0.7 * (1 - r / 300)) * (showCurves ? 0.6 : 1)} />
          )),
        )}
        {showCurves && (
          <g opacity={free ? 1 : fadeIn(t, 0.2, 0.8)}>
            {node.map((c) => (
              <polyline key={`n${c.k}`} points={poly(c.pts)} fill="none" stroke={C.muted} strokeWidth={1.4} strokeDasharray="3 5" opacity={0.7} />
            ))}
            {anti.map((c) => (
              <polyline key={`a${c.k}`} points={poly(c.pts)} fill="none" stroke={C.lamp} strokeWidth={c.k === 0 ? 3 : 2.2} strokeLinecap="round" />
            ))}
          </g>
        )}
      </g>

      <g>
        <line x1={SLX} y1={PANEL.y + 2} x2={SLX} y2={S1[1] - 5} stroke={C.muted} strokeWidth={5} />
        <line x1={SLX} y1={S1[1] + 5} x2={SLX} y2={S2[1] - 5} stroke={C.muted} strokeWidth={5} />
        <line x1={SLX} y1={S2[1] + 5} x2={SLX} y2={PANEL.y + PANEL.h - 2} stroke={C.muted} strokeWidth={5} />
        <line x1={10} y1={AY} x2={SLX - 4} y2={AY} stroke={color} strokeWidth={3.4} strokeLinecap="round" />
        <path d={`M${SLX - 14} ${AY} l-9 -5 l0 10 Z`} fill={color} />
        <MathText x={SLX - 8} y={S1[1] + 4} anchor="end" size={12} color={C.paper} tex="S_1" />
        <MathText x={SLX - 8} y={S2[1] + 4} anchor="end" size={12} color={C.paper} tex="S_2" />
      </g>

      <rect x={SCX} y={AY - SCREEN_HALF} width={12} height={2 * SCREEN_HALF} fill={C.ink2} />
      {showScreen && (
        <g opacity={free ? 1 : fadeIn(t, 0.2, 0.8)}>
          {strips.map((s) => (
            <rect key={s.y} x={SCX} y={s.y - 1.5} width={12} height={3.2} fill={color} opacity={s.i * 0.95} />
          ))}
          <polyline points={poly(profile)} fill="none" stroke={color} strokeWidth={2} strokeLinejoin="round" />
          <line x1={SCX + 20} y1={AY - SCREEN_HALF} x2={SCX + 20} y2={AY + SCREEN_HALF} stroke={C.muted} strokeWidth={1.2} />
          <MathText x={SCX + 24} y={PANEL.y + 12} size={11} color={C.paper} tex="I" />
        </g>
      )}
      <Label x={SCX + 6} y={PANEL.y + PANEL.h + 15} size={12} color={C.ink2} anchor="middle" weight={700}>
        экран
      </Label>

      {showProbe && (
        <g opacity={free ? 1 : fadeIn(t, 0.1, 0.5)}>
          <line x1={S1[0]} y1={S1[1]} x2={P[0]} y2={P[1]} stroke={C.lamp} strokeWidth={2.4} strokeLinecap="round" />
          <line x1={S2[0]} y1={S2[1]} x2={P[0]} y2={P[1]} stroke={C.violet} strokeWidth={2.4} strokeLinecap="round" />
          <line x1={longSrc[0]} y1={longSrc[1]} x2={Q2[0]} y2={Q2[1]} stroke={C.spark} strokeWidth={6} strokeLinecap="round" opacity={0.95} />
          <circle cx={P[0] + 6} cy={P[1]} r={7} fill="none" stroke={C.paper} strokeWidth={2.4} />
          <circle cx={SCX + 20 + Pint * 32} cy={P[1]} r={3.6} fill={C.paper} />
          <Halo x={mid(S1, P)[0] + 14} y={mid(S1, P)[1] - 6} size={12} color={C.lamp}>
            r₁
          </Halo>
          <Halo x={mid(S2, P)[0] + 14} y={mid(S2, P)[1] + 15} size={12} color={C.violet}>
            r₂
          </Halo>
        </g>
      )}

      {free && (
        <rect
          x={SCX - 20}
          y={PANEL.y}
          width={PANEL.w + PANEL.x - SCX + 20}
          height={PANEL.h}
          fill="transparent"
          style={{ touchAction: 'none', cursor: 'ns-resize' }}
          onPointerDown={(e) => {
            e.currentTarget.setPointerCapture(e.pointerId);
            drag(e);
          }}
          onPointerMove={drag}
        />
      )}

      {showFormula && (
        <g opacity={free ? 1 : fadeIn(t, 0.2, 0.8)}>
          <MathText halo x={12} y={21} size={14} tex={'\\Delta = k \\lambda'} />
          <Label x={12} y={38} size={12.5} color={C.ink2} weight={700}>
            максимум · минимум: (k+½)λ
          </Label>
        </g>
      )}
      <MathText x={348} y={21} anchor="end" size={14} tex={`\\lambda = ${Math.round(params.lam)}\\ нм`} />
      <MathText x={348} y={38} anchor="end" size={12.5} color={C.ink2} tex={`d = ${fmt(params.d)}\\ мкм`} />

      {showProbe && (
        <g opacity={free ? 1 : fadeIn(t, 0.1, 0.5)}>
          <MathText x={W2} y={273} anchor="middle" size={14} color={C.spark} tex={`\\Delta = r_2 - r_1 = ${num(m, 2)} \\lambda`} />
          <Label x={W2} y={290} size={14} color={kind === 'max' ? C.ok : kind === 'min' ? C.volt : C.ink2} anchor="middle">
            {kind === 'max' ? 'максимум: волны в фазе' : kind === 'min' ? 'минимум: волны в противофазе' : 'между максимумом и минимумом'}
          </Label>
        </g>
      )}
      {!showProbe && (
        <Label x={W2} y={282} size={13} color={C.ink2} anchor="middle" weight={700}>
          {showScreen ? 'полосы на экране: яркие и тёмные' : 'две щели — два когерентных источника'}
        </Label>
      )}
    </Stage>
  );
}

export const interference: Explainer = {
  id: 'xi-interference',
  grade: 'XI',
  theme: 3,
  title: 'Интерференция света',
  initial: { lam: 550, d: 3, y: 0, ...ON },
  glossary: {
    d: { name: 'расстояние между щелями', unit: 'м' },
    Δ: { name: 'разность хода двух волн до точки на экране', unit: 'м' },
    r_1: { name: 'расстояние от первой щели до точки P', unit: 'м' },
    r_2: { name: 'расстояние от второй щели до точки P', unit: 'м' },
    I: { name: 'интенсивность (яркость) на экране' },
    k: { name: 'целое число — порядок интерференционного максимума' },
    S_1: { name: 'первая щель-источник' },
    S_2: { name: 'вторая щель-источник' },
    L: { name: 'расстояние от щелей до экрана', unit: 'м' },
    x: { name: 'координата максимума на экране', unit: 'м' },
  },
  beats: [
    {
      chapter: 'явление',
      caption: 'Две узкие щели в экране — два когерентных источника. От каждой расходятся круговые волны.',
      params: { lam: 550, d: 3, y: 0, curves: 0, screen: 0, probe: 0, formula: 0 },
    },
    {
      chapter: 'явление',
      caption: 'На удалённом экране видны светлые и тёмные полосы — картина интерференции.',
      params: { lam: 550, d: 3, y: 0, curves: 1, screen: 1, probe: 0, formula: 0 },
    },
    {
      chapter: 'просто',
      caption: 'В каждую точку приходят два луча. Разность их путей Δ решает: усиление или гашение.',
      params: { lam: 550, d: 3, y: 0, curves: 1, screen: 1, probe: 1, formula: 0 },
    },
    {
      chapter: 'просто',
      caption: 'Если Δ равна целому числу длин волн — пики совпадают, ярко. Это интерференционный максимум.',
      params: { lam: 550, d: 3, y: yForDelta(1, 550, 3), curves: 1, screen: 1, probe: 1, formula: 1 },
    },
    {
      chapter: 'просто',
      caption: 'Если Δ на половину λ больше — гребень одной волны попадает в впадину другой: темно.',
      params: { lam: 550, d: 3, y: yForDelta(1.5, 550, 3), curves: 1, screen: 1, probe: 1, formula: 1 },
    },
    {
      chapter: 'просто',
      caption: 'Короче волна — полосы на экране расположены чаще, как более частые рисунки на воде.',
      params: { lam: 450, d: 3, y: 0, curves: 1, screen: 1, probe: 0, formula: 1 },
    },
    {
      chapter: 'формула',
      kind: 'formula',
      caption: 'Условие яркой полосы: разность хода — целое число длин волн.',
      formula: '\\Delta = k \\lambda',
      hl: ['Δ', 'k', 'λ'],
      params: { lam: 550, d: 3, y: yForDelta(1, 550, 3), ...ON },
    },
    {
      chapter: 'формула',
      kind: 'formula',
      caption: 'Тёмная полоса, когда разность хода на полволны «не совпадает».',
      formula: '\\Delta = (k + \\frac{1}{2}) \\lambda',
      hl: ['Δ', 'k', 'λ'],
      params: { lam: 550, d: 3, y: yForDelta(1.5, 550, 3), ...ON },
    },
    {
      chapter: 'пример',
      kind: 'example',
      caption: 'Эксперимент Юнга: $\\lambda = 600$ нм, расстояние между щелями $d = 0{,}3$ мм, экран в $L = 1{,}5$ м. Расстояние между соседними максимумами?',
      say: 'Длина волны шестьсот нанометров, щели в трети миллиметра, экран в полутора метрах. Найдём расстояние между соседними максимумами.',
      given: ['\\lambda = 600\\ нм', 'd = 0{,}3\\ мм', 'L = 1{,}5\\ м', 'L \\gg d'],
      steps: [
        '\\Delta \\approx \\frac{d \\cdot x}{L} \\approx k \\lambda \\to x \\approx \\frac{k \\lambda L}{d}',
        'x_1 = \\frac{\\lambda L}{d} = \\frac{600 \\cdot 10^{-9} \\cdot 1{,}5}{3 \\cdot 10^{-4}} = 3 \\cdot 10^{-3}\\ м',
        '\\Delta x = x_1 \\approx 3\\ мм между соседними светлыми полосами',
      ],
      params: { lam: 600, d: 3, y: 0, ...ON },
    },
    {
      chapter: 'главное',
      kind: 'summary',
      caption: 'Главное об интерференции.',
      points: [
        'Нужны когерентные источники — с постоянной разностью фаз.',
        'Максимум: $\\Delta = k \\lambda$, минимум: $\\Delta = (k + \\frac{1}{2}) \\lambda$.',
        'Чем меньше $\\lambda$ или больше $d$, тем чаще полосы на экране.',
        'Яркость плавно меняется с $\\Delta$: максимумы при $\\Delta = k\\lambda$, минимумы между ними.',
      ],
      params: { lam: 550, d: 3, y: 0, ...ON },
    },
  ],
  quiz: [
    {
      q: 'В точке экрана Δ = 2,5λ. Какая там полоса?',
      options: ['Светлая', 'Тёмная', 'Половина яркости всегда'],
      correct: 1,
      why: '$2{,}5 = 2 + \\frac{1}{2}$ — это условие минимума: волны в противофазе.',
    },
    {
      q: 'Длину волны уменьшили, щели и экран не трогали. Полосы…',
      options: ['Станут реже', 'Станут чаще', 'Исчезнут'],
      correct: 1,
      why: 'Ширина полос порядка $\\lambda L/d$: при меньшей $\\lambda$ соседние максимумы ближе друг к другу.',
    },
    {
      q: 'Зачем в опыте Юнга одну щель ставят перед двумя?',
      options: ['Чтобы получить когерентные волны на двух щелях', 'Чтобы увеличить λ', 'Чтобы убрать дифракцию'],
      correct: 0,
      why: 'Первая щель «подсвечивает» обе вторичные одной и той же волной — фазы связаны.',
    },
  ],
  controls: [
    { key: 'lam', label: 'Длина волны λ', min: 400, max: 700, step: 5, unit: 'нм', digits: 0 },
    { key: 'd', label: 'Расстояние между щелями d', min: 2, max: 3.5, step: 0.1, unit: 'мкм', digits: 1 },
    { key: 'y', label: 'Точка P на экране', min: -2.4, max: 2.4, step: 0.05, unit: 'мкм', digits: 2 },
  ],
  Scene,
};