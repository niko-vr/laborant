import { useRef } from 'react';
import type { PointerEvent } from 'react';
import { C, fadeIn, Label, num, Stage } from '../../kit';
import { MathText } from '../../math';
import type { Beat, Explainer, SceneProps } from '../../types';
import { clamp, storyTime, Sub, svgPoint } from './common';

type StoryBeat = { ms: number };

const G = 9.8;
const L_M = 1;
const L_PX = 132;
const PIVOT_X = 128;
const PIVOT_Y = 62;
const LEVEL_Y = PIVOT_Y + L_PX;
const BASE_Y = 252;
const BAR_H = 140;
const COL_W = 24;
const COLS = { pot: 262, kin: 292, tot: 322 };
const STEP = 1 / 240;

const ON = { height: 1, total: 1, eq: 1 };

type Sim = { key: number; time: number; hold: number; th: number; w: number };

function accel(th: number) {
  return -(G / L_M) * Math.sin(th);
}

function stepTo(sim: Sim, T: number) {
  let rem = T - Math.max(sim.time, sim.hold);
  sim.time = T;
  if (rem <= 0) return;
  while (rem > 1e-9) {
    const h = Math.min(STEP, rem);
    const a0 = accel(sim.th);
    sim.th += sim.w * h + 0.5 * a0 * h * h;
    sim.w += 0.5 * (a0 + accel(sim.th)) * h;
    rem -= h;
  }
}

function Column({ x, parts, label }: { x: number; parts: { h: number; color: string }[]; label: React.ReactNode }) {
  let y = BASE_Y;
  return (
    <g>
      <rect x={x} y={BASE_Y - BAR_H} width={COL_W} height={BAR_H} rx={4} fill="none" stroke={C.line} strokeWidth={2} />
      {parts.map((p, i) => {
        const h = Math.max(0, p.h);
        y -= h;
        return h > 0.3 ? <rect key={i} x={x} y={y} width={COL_W} height={h} fill={p.color} stroke={C.ink} strokeWidth={2} /> : null;
      })}
      <Label x={x + COL_W / 2} y={BASE_Y + 18} anchor="middle" size={14}>
        {label}
      </Label>
    </g>
  );
}

function Scene({ params, t, beat, setParam, storyBeats }: SceneProps & { storyBeats: StoryBeat[] }) {
  const free = beat === null;
  const { a, m, height, total, eq } = params;
  const T = storyTime(storyBeats, beat, t);
  const ref = useRef<Sim | null>(null);
  const key = Math.round(a);
  let sim = ref.current;
  if (!sim || sim.key !== key || T < sim.time - 1e-6) {
    const hold = beat === null ? 0.8 : T < 0.3 ? (storyBeats[0].ms ?? 3500) / 1000 : 1.2;
    sim = { key, time: T, hold: T + hold, th: -(key * Math.PI) / 180, w: 0 };
    ref.current = sim;
  }
  stepTo(sim, T);

  const th = sim.th;
  const th0 = (key * Math.PI) / 180;
  const E = m * G * L_M * (1 - Math.cos(th0));
  const Ep = m * G * L_M * (1 - Math.cos(th));
  const Ek = Math.max(0, 0.5 * m * L_M * L_M * sim.w * sim.w);
  const Esum = Ep + Ek;
  const v = Math.abs(sim.w) * L_M;
  const hM = L_M * (1 - Math.cos(th));
  const frac = (e: number) => clamp(e / Math.max(Esum, 1e-9), 0, 1);

  const bx = PIVOT_X + L_PX * Math.sin(th);
  const by = PIVOT_Y + L_PX * Math.cos(th);
  const r = 8 + 3 * m;
  const hPx = LEVEL_Y - by;

  const aHeight = free || height > 0 ? (free ? 1 : fadeIn(t)) : 0;
  const aTotal = free || total > 0 ? (free ? 1 : fadeIn(t)) : 0;
  const showSum = free || eq > 0;

  const drag = (e: PointerEvent<SVGGElement>) => {
    if (!free || !e.currentTarget.hasPointerCapture(e.pointerId)) return;
    const p = svgPoint(e);
    if (!p) return;
    const ang = (Math.atan2(Math.abs(p.x - PIVOT_X), p.y - PIVOT_Y) * 180) / Math.PI;
    setParam('a', clamp(Math.round(ang), 10, 50));
  };

  return (
    <Stage label="Маятник: превращения энергии">
      <line x1={PIVOT_X - 34} y1={PIVOT_Y - 8} x2={PIVOT_X + 34} y2={PIVOT_Y - 8} stroke={C.ink} strokeWidth={4} strokeLinecap="round" />
      <line x1={10} y1={LEVEL_Y} x2={250} y2={LEVEL_Y} stroke={C.muted} strokeWidth={1.5} strokeDasharray="4 5" />
      <Label x={252} y={LEVEL_Y + 16} size={12} color={C.ink2} anchor="end">
        h = 0
      </Label>

      {aHeight > 0 && hPx > 14 && (
        <g opacity={aHeight}>
          <line x1={bx} y1={by + r} x2={bx} y2={LEVEL_Y} stroke={C.volt} strokeWidth={2.5} strokeLinecap="round" strokeDasharray="2 5" />
          <MathText x={bx + (th < 0 ? -8 : 8)} y={(by + r + LEVEL_Y) / 2 + 5} size={14} color={C.volt} anchor={th < 0 ? 'end' : 'start'} tex="h" />
        </g>
      )}

      <line x1={PIVOT_X} y1={PIVOT_Y - 8} x2={bx} y2={by} stroke={C.ink2} strokeWidth={2.5} strokeLinecap="round" />
      <g
        onPointerDown={(e) => {
          if (!free) return;
          e.currentTarget.setPointerCapture(e.pointerId);
          drag(e);
        }}
        onPointerMove={drag}
        style={free ? { cursor: 'grab', touchAction: 'none' } : undefined}
      >
        <circle cx={bx} cy={by} r={r + 8} fill="transparent" />
        <circle cx={bx} cy={by} r={r} fill={C.lamp} stroke={C.ink} strokeWidth={2.5} />
      </g>
      <circle cx={PIVOT_X} cy={PIVOT_Y - 8} r={3.5} fill={C.ink} />

      <line x1={COLS.pot - 8} y1={BASE_Y} x2={COLS.tot + COL_W + 8} y2={BASE_Y} stroke={C.ink} strokeWidth={3} strokeLinecap="round" />
      <Column
        x={COLS.pot}
        parts={[{ h: frac(Ep) * BAR_H, color: C.volt }]}
        label={
          <>
            E<Sub>п</Sub>
          </>
        }
      />
      <Column
        x={COLS.kin}
        parts={[{ h: frac(Ek) * BAR_H, color: C.spark }]}
        label={
          <>
            E<Sub>к</Sub>
          </>
        }
      />
      <Label x={COLS.pot + COL_W / 2} y={BASE_Y - frac(Ep) * BAR_H - 6} anchor="middle" size={12} color={C.volt}>
        {num(Ep, 1)}
      </Label>
      <Label x={COLS.kin + COL_W / 2} y={BASE_Y - frac(Ek) * BAR_H - 6} anchor="middle" size={12} color={C.spark}>
        {num(Ek, 1)}
      </Label>
      {aTotal > 0 && (
        <g opacity={aTotal}>
          <Column
            x={COLS.tot}
            parts={[
              { h: frac(Ep) * BAR_H, color: C.volt },
              { h: frac(Ek) * BAR_H, color: C.spark },
            ]}
            label="E"
          />
          <line x1={COLS.pot - 4} y1={BASE_Y - BAR_H} x2={COLS.tot + COL_W + 4} y2={BASE_Y - BAR_H} stroke={C.ink2} strokeWidth={1.5} strokeDasharray="4 4" />
          <Label x={COLS.tot + COL_W / 2} y={BASE_Y - BAR_H - 6} anchor="middle" size={12} color={C.ink}>
            {num(E, 1)}
          </Label>
        </g>
      )}
      <Label x={COLS.pot - 6} y={BASE_Y + 38} size={12} color={C.ink2}>
        энергия, Дж
      </Label>

      {showSum && (
        <MathText halo x={14} y={28} size={15} tex={"E = E_п + E_к = \\text{const}"} />
      )}
      {!showSum && (
        <MathText halo x={14} y={28} size={15} tex="E_п = m g h" />
      )}
      {free && (
        <>
          <Label x={14} y={270} size={13} color={C.ink2}>
            h = {num(hM * 100, 0)} см
          </Label>
          <Label x={14} y={288} size={13} color={C.ink2}>
            v = {num(v, 1)} м/с
          </Label>
        </>
      )}
    </Stage>
  );
}

const beatList: Beat[] = [
  {
    chapter: 'явление',
    caption: 'Маятник отклонили и отпустили — груз качается туда-сюда.',
    ms: 3500,
    params: { a: 30, m: 1, height: 0, total: 0, eq: 0 },
  },
  {
    chapter: 'явление',
    caption: 'В крайней точке груз почти стоит. Внизу пролетает быстрее всего.',
    ms: 4500,
    params: { a: 30, m: 1, height: 0, total: 0, eq: 0 },
  },
  {
    chapter: 'просто',
    caption: 'Вверху груз выше «нулевого» уровня — у него есть потенциальная энергия положения.',
    ms: 4000,
    params: { a: 35, m: 1, height: 1, total: 0, eq: 0 },
  },
  {
    chapter: 'просто',
    caption: 'Падая, груз набирает скорость: потенциальная энергия переходит в кинетическую — энергию движения.',
    ms: 4500,
    params: { a: 35, m: 1, height: 1, total: 1, eq: 0 },
  },
  {
    chapter: 'просто',
    caption: 'Сумма двух видов энергии в любой момент одна и та же — энергия только переходит из вида в вид.',
    ms: 5000,
    params: { a: 35, m: 1, height: 1, total: 1, eq: 1 },
  },
  {
    chapter: 'формула',
    kind: 'formula',
    caption: 'Потенциальная энергия зависит от массы, ускорения свободного падения и высоты.',
    formula: 'E_п = m g h',
    hl: ['E_п', 'm', 'g', 'h'],
    params: { a: 40, m: 1, ...ON },
  },
  {
    chapter: 'формула',
    kind: 'formula',
    caption: 'Кинетическая энергия зависит от массы и скорости.',
    formula: 'E_к = \\frac{m v^2}{2}',
    hl: ['E_к', 'm', 'v'],
    params: { a: 25, m: 1, ...ON },
  },
  {
    chapter: 'формула',
    kind: 'formula',
    caption: 'Без трения полная механическая энергия не меняется.',
    formula: 'E = E_п + E_к = \\text{const}',
    hl: ['E', 'E_п', 'E_к'],
    params: { a: 30, m: 1, ...ON },
  },
  {
    chapter: 'пример',
    kind: 'example',
    caption: 'Груз 0,5 кг подняли на высоту 0,4 м. Найдём его потенциальную энергию в верхней точке.',
    given: ['m = 0{,}5\\ кг', 'h = 0{,}4\\ м', 'g = 10\\ м/с^2'],
    steps: [
      'E_п = m g h',
      'E_п = 0{,}5 \\cdot 10 \\cdot 0{,}4 = 2\\ Дж',
        'Внизу E_к = 2\\ Дж (скорость максимальная, трения нет)',
      'v = \\sqrt{\\frac{2 E_к}{m}} = \\sqrt{\\frac{4}{0{,}5}} = 2{,}8\\ м/с',
    ],
    params: { a: 40, m: 0.5, ...ON },
  },
  {
    chapter: 'главное',
    kind: 'summary',
    caption: 'Закон сохранения механической энергии.',
    points: [
      '$E_п = m g h$ — энергия из-за высоты.',
      '$E_к = \\frac{mv^2}{2}$ — энергия движения.',
      'Без трения $E = E_п + E_к$ не меняется: одна энергия переходит в другую.',
      'Чем выше отпустили маятник, тем больше его полная энергия.',
    ],
    params: { a: 45, m: 1.2, ...ON },
  },
];

const storyBeats: StoryBeat[] = beatList.map((b, i) => ({ ms: b.ms ?? [3500, 4500, 4000, 4500, 5000, 4000, 4000, 4000, 4500, 4000][i] ?? 4000 }));

function SceneWrap(props: SceneProps) {
  return <Scene {...props} storyBeats={storyBeats} />;
}

export const energy: Explainer = {
  id: 'ix-energy',
  grade: 'IX',
  theme: 4,
  title: 'Закон сохранения энергии',
  initial: { a: 30, m: 1, ...ON },
  glossary: {
    E_п: { name: 'потенциальная энергия — энергия положения', unit: 'Дж' },
    E_к: { name: 'кинетическая энергия — энергия движения', unit: 'Дж' },
    E: { name: 'полная механическая энергия', unit: 'Дж' },
    h: { name: 'высота груза над нулевым уровнем', unit: 'м' },
  },
  beats: beatList,
  quiz: [
    {
      q: 'Маятник в крайней верхней точке. Какая энергия там максимальна?',
      options: ['Кинетическая', 'Потенциальная', 'Обе одинаковы и максимальны'],
      correct: 1,
      why: 'Вверху скорость почти нулевая, зато высота наибольшая — почти вся энергия в виде $E_п$.',
    },
    {
      q: 'В нижней точке (без трения) что происходит с полной энергией $E$?',
      options: ['Уменьшается', 'Увеличивается', 'Остаётся такой же, как вверху'],
      correct: 2,
      why: 'Энергия переходит из потенциальной в кинетическую, но сумма $E_п + E_к$ постоянна.',
    },
    {
      q: 'Массу груза удвоили, угол отклонения тот же. Как изменится полная энергия?',
      options: ['Удвоится', 'Не изменится', 'Уменьшится вдвое'],
      correct: 0,
      why: '$E_п = mgh$ и $E_к = mv^2/2$ пропорциональны массе — при том же положении энергия вдвое больше.',
    },
  ],
  controls: [
    { key: 'a', label: 'Начальный угол отклонения', min: 10, max: 50, step: 5, unit: '°', digits: 0 },
    { key: 'm', label: 'Масса груза m', min: 0.2, max: 2, step: 0.2, unit: 'кг', digits: 1 },
  ],
  Scene: SceneWrap,
};