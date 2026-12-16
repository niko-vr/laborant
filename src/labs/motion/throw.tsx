import { useEffect, useRef, useState } from 'react';
import { Handle } from '../../input/Handle';
import { buzz, clamp, useDrag } from '../../input/drag';
import { Zoom } from '../../instruments/Zoom';
import { Controls, KitTray, LabStage, toggle } from '../kit';
import type { Page } from '../notebook';
import type { BenchProps, LabModule } from '../types';
import { useRun, useShake } from './anim';
import { roundTo } from './geom';
import { Ball, Shake, WoodScale } from './parts';
import { THROW, flightTime, rangeOf, rangeShown } from './throw.physics';

const FLOOR = 400;
const PX_Y = 240;
const PX_X = 142;
const LIP = 158;
const ROLL = 0.1;
const HEIGHTS = THROW.heights;
const RULER_Y = FLOOR - PX_Y;

type Phase = 'hold' | 'run' | 'done';
type Mark = { h: number; s: number; pts: number[][] };
type State = { placed: string[]; h: number; marks: Mark[]; settled: { h: number; s: number; trial: string } | null };

const KIT = [
  { id: 'stand', title: 'Стол' },
  { id: 'ball', title: 'Шарик' },
  { id: 'ruler', title: 'Линейка' },
  { id: 'tape', title: 'Лента' },
];

const tableY = (h: number) => FLOOR - h * PX_Y;
const nearestH = (h: number) => HEIGHTS.reduce((best, x) => (Math.abs(x - h) < Math.abs(best - h) ? x : best), HEIGHTS[0]);

export const HORIZONTAL: LabModule<State> = {
  id: 'ix-6',
  grade: 'IX',
  n: 6,
  title: 'Изучение движения тела, брошенного горизонтально',
  short: 'Бросок',
  goal: 'Найти скорость шарика в момент отрыва по высоте стола и дальности полёта.',
  steps: [
    'Поставь стол, шарик, линейку и ленту на полу.',
    'Выбери высоту стола и прочитай её по линейке.',
    'Отпусти шарик с жёлоба. На бумаге останется след и метка падения.',
    'Измерь дальность $s$ лентой от края стола до метки.',
    'Повтори для трёх высот. $t = \\sqrt{\\frac{2h}{g}}$, $v_0 = \\frac{s}{t}$, $g = 9{,}81$ Н/кг.',
  ],
  equipment: [
    { title: 'Стол с желобом', note: 'высота 0,60–1,00 м' },
    { title: 'Шарик' },
    { title: 'Линейка', note: 'высота стола' },
    { title: 'Лента на бумаге', note: 'дальность от края' },
  ],
  initial: { placed: [], h: 0.8, marks: [], settled: null },
  Bench: ThrowBench,
  notebook: {
    columns: [
      { key: 'h', label: 'h', unit: 'м', digits: 2, tol: 0.01 },
      { key: 's', label: 's', unit: 'м', digits: 2, tol: 0.015 },
    ],
    derived: [
      { key: 't', label: 't', unit: 'с', digits: 2, formula: 't = \\sqrt{\\frac{2h}{g}}', calc: (v) => (v.h > 0 ? Math.sqrt((2 * v.h) / THROW.g) : null) },
      { key: 'v', label: 'v_0', unit: 'м/с', digits: 2, formula: 'v_0 = \\frac{s}{t}', calc: (v) => (v.t > 0 ? v.s / v.t : null) },
    ],
    result: {
      key: 'vmean',
      label: '\\bar{v_0}',
      unit: 'м/с',
      digits: 2,
      formula: '\\bar{v_0}',
      calc: (rows) => (rows.length ? rows.reduce((sum, r) => sum + (r.v ?? 0), 0) / rows.length : null),
      truth: THROW.v0,
      rel: 0.03,
    },
    minRows: 3,
    conclusion: 'скорость отрыва одна и та же, около 3 м/с: время полёта зависит только от высоты.',
  },
  // Частая ошибка: дальность в последнем опыте меряют от дальнего края стола, а не от точки под кромкой.
  slip: (page: Page) => {
    if (!page.rows.length) return page;
    const rows = page.rows.map((r) => ({ ...r, values: { ...r.values } }));
    const last = rows[rows.length - 1].values;
    last.s = roundTo(last.s + THROW.lip, 2);
    if (last.t > 0) last.v = roundTo(last.s / last.t, 2);
    const result = roundTo(rows.reduce((sum, r) => sum + r.values.v, 0) / rows.length, 2);
    return { rows, result };
  },
};

function poseAt(h: number, t: number) {
  const y0 = tableY(h) - 13;
  if (t <= 0) return { x: LIP - 42, y: y0, fly: false, done: false };
  if (t < ROLL) {
    const k = t / ROLL;
    return { x: LIP - 42 * (1 - k * k), y: y0, fly: false, done: false };
  }
  const tf = t - ROLL;
  const ft = flightTime(h);
  if (tf >= ft) return { x: LIP + rangeOf(h) * PX_X, y: FLOOR - 13, fly: false, done: true };
  return { x: LIP + THROW.v0 * tf * PX_X, y: y0 + 0.5 * THROW.g * tf * tf * PX_Y, fly: true, done: false };
}

function ThrowBench({ state, setState, log, readOnly }: BenchProps<State>) {
  const svg = useRef<SVGSVGElement>(null);
  const has = (id: string) => state.placed.includes(id);
  const ready = has('stand') && has('ball');
  const [mot, setMot] = useState<{ phase: Phase; t: number }>({ phase: 'hold', t: 0 });
  const [dragH, setDragH] = useState<number | null>(null);
  const [hit, setHit] = useState(0);
  const [zoom, setZoom] = useState(false);
  const stop = useRef(false);
  const trace = useRef<number[][]>([]);
  const amp = useShake(hit);
  const h = dragH ?? state.h;
  const pose = mot.phase === 'hold' ? poseAt(h, 0) : poseAt(state.h, mot.t);

  useRun(mot.phase === 'run', (t) => {
    if (stop.current) return;
    const p = poseAt(state.h, t);
    if (p.fly || t >= ROLL) {
      const last = trace.current[trace.current.length - 1];
      if (!last || Math.hypot(p.x - last[0], p.y - last[1]) > 4) trace.current.push([roundTo(p.x, 1), roundTo(p.y, 1)]);
    }
    if (p.done) {
      stop.current = true;
      setHit((n) => n + 1);
      buzz([14, 32, 18]);
      const s = rangeShown(state.h);
      const pts = trace.current.slice();
      setMot({ phase: 'done', t });
      setState((st) => ({
        ...st,
        marks: [...st.marks.filter((m) => m.h !== st.h), { h: st.h, s, pts }],
        settled: { h: st.h, s, trial: `h=${st.h.toFixed(1)}` },
      }));
      return;
    }
    setMot({ phase: 'run', t });
  });

  useEffect(() => {
    if (!state.settled || !has('ruler') || !has('tape')) return;
    const row = state.settled;
    const timer = window.setTimeout(() => {
      log({ key: 'h', value: row.h, trial: row.trial });
      log({ key: 's', value: row.s, trial: row.trial });
    }, 550);
    return () => window.clearTimeout(timer);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [state.settled, state.placed]);

  const release = () => {
    if (readOnly || !ready || mot.phase === 'run') return;
    stop.current = false;
    trace.current = [];
    setMot({ phase: 'run', t: 0 });
    buzz(8);
  };

  const top = tableY(h);
  const knob = { x: LIP - 81, y: top + 2 };
  const onPointer = useDrag<'clamp' | 'ball' | 'paper'>(svg, {
    disabled: readOnly || mot.phase === 'run',
    start: (p) => {
      if (ready && Math.hypot(p.x - knob.x, p.y - knob.y) < 32) return 'clamp';
      if (ready && Math.hypot(p.x - pose.x, p.y - pose.y) < 32) return 'ball';
      if (has('tape') && p.y > FLOOR - 24 && p.x > LIP - 10) return 'paper';
      return false;
    },
    move: (p, what) => {
      if (what !== 'clamp') return;
      setDragH(clamp((FLOOR - p.y) / PX_Y, HEIGHTS[0], HEIGHTS[2]));
      setMot({ phase: 'hold', t: 0 });
    },
    end: (p, what) => {
      if (what !== 'clamp') return;
      const next = nearestH(clamp((FLOOR - p.y) / PX_Y, HEIGHTS[0], HEIGHTS[2]));
      setState((st) => ({ ...st, h: next }));
      setDragH(null);
      setMot({ phase: 'hold', t: 0 });
      buzz(10);
    },
    tap: (_, what) => {
      if (what === 'ball') release();
      if (what === 'paper') setZoom(true);
    },
  });

  let coach: string | null = null;
  if (!ready) coach = 'Поставь стол и шарик';
  else if (!has('ruler') || !has('tape')) coach = 'Поставь линейку и ленту';
  else if (mot.phase === 'hold') coach = 'Выбери высоту и отпусти';
  else if (mot.phase === 'done') coach = 'Коснись ленты — снять дальность';

  const focus = state.marks[state.marks.length - 1];
  const zx = focus ? LIP + focus.s * PX_X : LIP + 80;

  return (
    <>
      <LabStage ref={svg} viewBox="0 0 400 540" label="Стол, шарик, линейка и лента на полу" coach={coach} readOnly={readOnly}>
        <g onPointerDown={onPointer} data-phase={mot.phase}>
          <rect width={400} height={540} fill="transparent" />
          {has('ruler') && <WoodScale x={58} y={RULER_Y} length={PX_Y} spec={{ min: 0, max: 100, minor: 5, major: 20, mid: 10 }} vertical reverse side={-1} />}
          <Shake amp={amp}>
            {has('tape') && (
              <g pointerEvents="none">
                <rect x={LIP - 4} y={FLOOR - 4} width={PX_X * 1.55} height={46} rx={4} fill="#F7F1E4" stroke="#E2D3B4" />
                <WoodScale x={LIP} y={FLOOR + 6} length={PX_X * 1.5} spec={{ min: 0, max: 150, minor: 5, major: 20, mid: 10 }} />
              </g>
            )}
            {has('stand') && <Table top={top} />}
            {state.marks.map((m) => (
              <g key={m.h} pointerEvents="none">
                {m.pts.length > 1 && <polyline points={m.pts.map((p) => p.join(',')).join(' ')} fill="none" stroke="#FF5B3A" strokeWidth={2} strokeLinejoin="round" strokeLinecap="round" opacity={0.45} />}
                <Landing x={LIP + m.s * PX_X} />
              </g>
            ))}
            {mot.phase === 'run' && trace.current.length > 1 && (
              <polyline points={trace.current.map((p) => p.join(',')).join(' ')} fill="none" stroke="#FF5B3A" strokeWidth={2.4} strokeLinejoin="round" strokeLinecap="round" pointerEvents="none" />
            )}
            {has('ball') && ready && <Ball x={pose.x} y={pose.y} />}
            {has('stand') && mot.phase !== 'run' && (
              <Handle x={knob.x} y={knob.y} label="Высота стола" value={state.h} min={0.6} max={1} step={0.2} hit={26} disabled={readOnly} valueText={`${Math.round(state.h * 100)} см`} onChange={(v) => setState((st) => ({ ...st, h: nearestH(v) }))} />
            )}
          </Shake>
        </g>
      </LabStage>
      <KitTray items={KIT} placed={state.placed} readOnly={readOnly} onToggle={(id) => setState((s) => ({ ...s, placed: toggle(s.placed, id) }))}>
        <Controls>
          <div className="chip-row" aria-label="Высота стола">
            {HEIGHTS.map((x) => (
              <button key={x} type="button" aria-pressed={state.h === x} disabled={readOnly || mot.phase === 'run'} onClick={() => { setState((s) => ({ ...s, h: x })); setMot({ phase: 'hold', t: 0 }); }}>
                {Math.round(x * 100)} см
              </button>
            ))}
          </div>
          <button className="btn small" type="button" disabled={readOnly || !ready || mot.phase === 'run'} onClick={release}>
            Отпустить
          </button>
        </Controls>
      </KitTray>
      <Zoom open={zoom} title="Метка на ленте" viewBox={`${zx - 40} ${FLOOR - 6} 88 46`} onClose={() => setZoom(false)}>
        <rect x={zx - 50} y={FLOOR - 14} width={120} height={64} fill="#F7F1E4" />
        <WoodScale x={LIP} y={FLOOR + 6} length={PX_X * 1.45} spec={{ min: 0, max: 145, minor: 1, major: 10, mid: 5 }} size={0.62} />
        {focus && <Landing x={LIP + focus.s * PX_X} />}
      </Zoom>
    </>
  );
}

function Table({ top }: { top: number }) {
  return (
    <g pointerEvents="none">
      <line x1={72} y1={RULER_Y} x2={72} y2={FLOOR} stroke="#7D8590" strokeWidth={4} strokeLinecap="round" />
      {HEIGHTS.map((x) => (
        <line key={x} x1={64} x2={80} y1={tableY(x)} y2={tableY(x)} stroke="#4A4F57" strokeWidth={2} />
      ))}
      <rect x={LIP - 88} y={top} width={88} height={11} rx={2} fill="#E7C99A" stroke="#C4A574" />
      <rect x={LIP - 76} y={top + 11} width={7} height={FLOOR - top - 11} fill="#8A919A" />
      <rect x={LIP - 24} y={top + 11} width={7} height={FLOOR - top - 11} fill="#8A919A" />
      <rect x={LIP - 90} y={top - 6} width={18} height={16} rx={4} fill="#5B6470" />
    </g>
  );
}

function Landing({ x }: { x: number }) {
  return (
    <g pointerEvents="none">
      <circle cx={x} cy={FLOOR + 10} r={4.5} fill="#23211E" />
      <circle cx={x} cy={FLOOR + 10} r={9} fill="none" stroke="#FF5B3A" strokeWidth={1.6} />
    </g>
  );
}
