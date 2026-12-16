import { useEffect, useMemo, useRef } from 'react';
import { buzz, clamp, quantize, useDrag } from '../../input/drag';
import { Handle } from '../../input/Handle';
import { LinearTicks } from '../../instruments/scale';
import { Controls, KitTray, LabStage, toggle } from '../kit';
import type { Page } from '../notebook';
import type { BenchProps, LabModule } from '../types';
import { useLabClock } from './oscillator';
import { Bob, Clamp, Retort, WatchBlock } from './parts';

/** Ускорение, которое даёт установка. Ученик находит его сам. */
export const G = 9.81;
export const TURNS = 10;
export const MIN_CM = 20;
export const MAX_CM = 100;

export const periodAt = (lengthM: number, g = G) => 2 * Math.PI * Math.sqrt(lengthM / g);
export const omegaAt = (lengthM: number, g = G) => Math.sqrt(g / lengthM);
export const gravityFrom = (lengthM: number, period: number) => (period > 0 ? (4 * Math.PI * Math.PI * lengthM) / (period * period) : null);

const PIVOT_X = 196;
const BOB_Y = 456;
const PX = 3.2;
const AMAX = 0.22;
const AIM = 0.2;
const ROD = 308;
const RULER = { x: 34, top: BOB_Y - MAX_CM * PX, len: MAX_CM * PX };
const RULER_SPEC = { min: 0, max: MAX_CM, minor: 1, major: 10, mid: 5 };

const pivotY = (cm: number) => BOB_Y - cm * PX;

function snapCm(raw: number, current: number) {
  const q = clamp(quantize(raw, 1, MIN_CM), MIN_CM, MAX_CM);
  if (Math.abs(raw - current) < 0.65) return current;
  return q;
}

type State = { placed: string[]; lengthCm: number };

const KIT = [
  { id: 'stand', title: 'Штатив с нитью' },
  { id: 'bob', title: 'Груз' },
  { id: 'ruler', title: 'Линейка' },
  { id: 'watch', title: 'Секундомер' },
];

function GravityBench({ state, setState, log, readOnly }: BenchProps<State>) {
  const svg = useRef<SVGSVGElement>(null);
  const cm = clamp(state.lengthCm, MIN_CM, MAX_CM);
  const clock = useLabClock(omegaAt(cm / 100), 'pendulum');
  const { snap } = clock;
  const has = (id: string) => state.placed.includes(id);
  const ready = has('stand') && has('bob');
  const len = cm * PX;
  const y0 = pivotY(cm);
  const ang = ready && snap.pose !== 'rest' ? snap.x : 0;
  const bob = { x: PIVOT_X + len * Math.sin(ang), y: y0 + len * Math.cos(ang) };
  const lastCm = useRef(cm);

  const setCm = (next: number, haptic = true) => {
    const v = clamp(Math.round(next), MIN_CM, MAX_CM);
    if (v === lastCm.current) return;
    lastCm.current = v;
    if (snap.pose === 'swing') clock.rest();
    if (haptic) buzz(10);
    setState((s) => ({ ...s, lengthCm: v }));
  };

  useEffect(() => {
    if (readOnly) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.code !== 'Space') return;
      const tag = (e.target as HTMLElement | null)?.tagName;
      if (tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'BUTTON' || tag === 'A') return;
      e.preventDefault();
      if (has('watch') && ready) clock.toggleWatch();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [readOnly, clock.toggleWatch, state.placed, ready]);

  const mark = !snap.running && snap.stopped ? `${snap.t.toFixed(3)}:${snap.count}:${cm}` : '';
  useEffect(() => {
    if (!mark || !has('watch') || !ready || !has('ruler')) return;
    const trial = `l=${(cm / 100).toFixed(2)}`;
    const t = snap.t;
    const length = cm / 100;
    const id = window.setTimeout(() => {
      log({ key: 'l', value: length, trial });
      log({ key: 't', value: t, trial });
    }, 500);
    return () => window.clearTimeout(id);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [mark]);

  const onPointer = useDrag(svg, {
    disabled: readOnly || !ready,
    start: (p) => {
      const toBob = Math.hypot(p.x - bob.x, p.y - bob.y);
      const toClamp = Math.hypot(p.x - PIVOT_X, p.y - y0);
      if (toBob < 40 && toBob <= toClamp + 6) return 'bob' as const;
      if (toClamp < 40) return 'clamp' as const;
      return false;
    },
    move: (p, ctx) => {
      if (ctx === 'bob') {
        clock.setAim(clamp(Math.atan2(p.x - PIVOT_X, p.y - y0), -AMAX, AMAX));
      } else {
        const next = snapCm((BOB_Y - p.y) / PX, lastCm.current);
        setCm(next);
      }
    },
    end: (_p, ctx) => {
      if (ctx === 'bob') clock.release();
    },
    tap: (_p, ctx) => {
      if (ctx === 'bob') {
        if (snap.pose === 'held') clock.release();
        else clock.hold(AIM);
      }
    },
  });

  const ruler = useMemo(
    () => (
      <g pointerEvents="none">
        <rect x={RULER.x} y={RULER.top - 8} width={34} height={RULER.len + 16} rx={4} fill="#F3D9A4" stroke="#B88A3E" strokeWidth={1.2} />
        <LinearTicks spec={RULER_SPEC} x0={RULER.x + 6} y0={RULER.top} length={RULER.len} vertical reverse side={1} size={0.72} />
        <text x={RULER.x + 17} y={RULER.top - 12} fontSize={11} fontWeight={800} fill="#8A6A2E" textAnchor="middle">
          см
        </text>
      </g>
    ),
    [],
  );

  let coach: string | null = null;
  if (!has('stand') || !has('bob')) coach = 'Поставь штатив и груз';
  else if (!has('ruler')) coach = 'Поставь линейку у нити';
  else if (!has('watch')) coach = 'Поставь секундомер';
  else if (snap.pose === 'rest' && !snap.running) coach = 'Прочитай длину и отклони груз';
  else if (snap.pose === 'held') coach = 'Отпусти и пусти секундомер';
  else if (!snap.running) coach = 'Пусти секундомер';
  else if (snap.count < TURNS) coach = 'Считай до десяти и останови';
  else coach = 'Десять есть — останови';

  return (
    <>
      <LabStage ref={svg} viewBox="0 0 400 540" label="Математический маятник, линейка и секундомер" coach={coach} readOnly={readOnly}>
        <g onPointerDown={onPointer} data-pose={snap.pose}>
          <rect width={400} height={540} fill="transparent" />
          {has('ruler') && ruler}
          {has('stand') && (
            <>
              <Retort rodX={ROD} armY={y0} x1={ROD} x2={PIVOT_X} />
              {has('ruler') && <line x1={RULER.x + 34} y1={y0} x2={PIVOT_X - 16} y2={y0} stroke="#C4B49A" strokeWidth={1} strokeDasharray="3 4" pointerEvents="none" />}
              <Clamp x={PIVOT_X} y={y0} />
            </>
          )}
          {ready && (
            <>
              <line x1={PIVOT_X} y1={y0 + 8} x2={bob.x} y2={bob.y} stroke="#23211E" strokeWidth={1.6} pointerEvents="none" />
              <Bob x={bob.x} y={bob.y} r={16} />
              <Handle
                x={PIVOT_X}
                y={y0}
                label="Зажим, длина нити"
                value={cm}
                min={MIN_CM}
                max={MAX_CM}
                step={1}
                valueText={`${cm} сантиметров`}
                disabled={readOnly}
                onChange={(v) => setCm(v)}
                hit={26}
              />
              <Handle
                x={bob.x}
                y={bob.y}
                label="Груз маятника"
                value={Math.round((ang * 180) / Math.PI)}
                min={-12}
                max={12}
                step={2}
                valueText={snap.pose === 'swing' ? 'качается' : 'отклонение груза'}
                disabled={readOnly}
                onChange={(deg) => clock.hold((deg * Math.PI) / 180)}
                hit={28}
              />
            </>
          )}
          {has('watch') && <WatchBlock x={86} y={62} t={snap.t} running={snap.running} count={snap.count} />}
        </g>
      </LabStage>
      <KitTray
        items={KIT}
        placed={state.placed}
        readOnly={readOnly}
        onToggle={(id) => {
          if (state.placed.includes(id) && (id === 'stand' || id === 'bob')) clock.rest();
          setState((s) => ({ ...s, placed: toggle(s.placed, id) }));
        }}
      >
        <Controls>
          <button className="btn ghost" disabled={readOnly || !has('stand') || cm <= MIN_CM} onClick={() => setCm(cm - 5)}>
            −5 см
          </button>
          <button className="btn ghost" disabled={readOnly || !has('stand') || cm >= MAX_CM} onClick={() => setCm(cm + 5)}>
            +5 см
          </button>
          <button className="btn ghost" disabled={readOnly || !ready || snap.running} onClick={() => clock.hold(AIM)}>
            Отклонить
          </button>
          <button className="btn ghost" disabled={readOnly || snap.pose !== 'held'} onClick={() => clock.release()}>
            Отпустить
          </button>
          <button className="btn" disabled={readOnly || !has('watch') || !ready} onClick={() => clock.toggleWatch()}>
            {snap.running ? 'Стоп' : 'Пуск'}
          </button>
        </Controls>
      </KitTray>
    </>
  );
}

export const GRAVITY: LabModule<State> = {
  id: 'xi-2',
  grade: 'XI',
  n: 2,
  title: 'Измерение ускорения свободного падения с помощью математического маятника',
  short: 'Маятник и g',
  goal: 'Измерить ускорение свободного падения по периоду колебаний математического маятника.',
  steps: [
    'Поставь штатив, груз, линейку и секундомер.',
    'Зажим двигай по стойке: длина нити — отметка линейки у зажима, ноль у центра покоящегося груза. Шаг 1 см.',
    'Отклони груз на небольшой угол, отпусти и измерь время десяти колебаний.',
    'Посчитай $T = t/10$ и $g = 4\\pi^2 l / T^2$.',
    'Повтори для двух или трёх длин и найди среднее g.',
  ],
  equipment: [
    { title: 'Штатив с нитью', note: 'длина 20–100 см' },
    { title: 'Груз' },
    { title: 'Линейка', note: 'цена деления 1 см' },
    { title: 'Секундомер', note: 'электронный, 0,01 с' },
  ],
  initial: { placed: [], lengthCm: 50 },
  Bench: GravityBench,
  notebook: {
    columns: [
      { key: 'l', label: 'l', unit: 'м', digits: 2, tol: 0.005 },
      { key: 't', label: 't', unit: 'с', digits: 2, tol: 0.01 },
    ],
    derived: [
      { key: 'T', label: 'T', unit: 'с', digits: 3, formula: 'T = \\frac{t}{10}', calc: (v) => v.t / TURNS, rel: 0.02 },
      {
        key: 'g',
        label: 'g',
        unit: 'м/с^2',
        digits: 2,
        formula: 'g = \\frac{4\\pi^2 l}{T^2}',
        calc: (v) => (v.T > 0 ? (4 * Math.PI * Math.PI * v.l) / (v.T * v.T) : null),
        rel: 0.04,
      },
    ],
    result: {
      key: 'gmean',
      label: '\\bar{g}',
      unit: 'м/с^2',
      digits: 2,
      formula: '\\bar{g} = \\frac{g_1 + g_2 + g_3}{3}',
      calc: (rows) => (rows.length ? rows.reduce((s, r) => s + r.g, 0) / rows.length : null),
      truth: G,
      rel: 0.05,
    },
    minRows: 2,
    conclusion: 'ускорение свободного падения получается около 9,8 м/с² и не зависит от длины нити.',
  },
  // Частая ошибка: в последней строке забыли квадрат периода.
  slip: (page: Page) => {
    if (page.rows.length < 2) return page;
    const rows = page.rows.map((r) => ({ ...r, values: { ...r.values } }));
    const last = rows[rows.length - 1].values;
    last.g = Math.round(((4 * Math.PI * Math.PI * last.l) / last.T) * 100) / 100;
    const mean = rows.reduce((s, r) => s + r.values.g, 0) / rows.length;
    return { rows, result: Math.round(mean * 100) / 100 };
  },
};
