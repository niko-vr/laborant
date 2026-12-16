import { useEffect, useRef, useState } from 'react';
import { Handle } from '../../input/Handle';
import { buzz, clamp, quantize, useDrag } from '../../input/drag';
import { Ruler } from '../../instruments/Ruler';
import { Stopwatch } from '../../instruments/Stopwatch';
import { Controls, KitTray, LabStage, toggle } from '../kit';
import type { Page } from '../notebook';
import type { BenchProps, LabModule } from '../types';
import { useRun, useShake } from './anim';
import { CIRCULAR, periodFor, tenShown } from './circular.physics';
import { roundTo } from './geom';
import { Ball, Shake } from './parts';

const C = { x: 196, y: 250 };
const PX = 180;
const RADII = [0.3, 0.4, 0.5];
const SPEC = { min: 0, max: 60, minor: 5, major: 10, mid: 5 };

type Phase = 'hold' | 'run' | 'done';
type Settled = { r: number; t: number; trial: string };
type State = { placed: string[]; r: number; settled: Settled | null };

const KIT = [
  { id: 'stand', title: 'Штатив' },
  { id: 'load', title: 'Груз' },
  { id: 'watch', title: 'Секундомер' },
  { id: 'ruler', title: 'Линейка' },
];

export const CIRCULAR_LAB: LabModule<State> = {
  id: 'ix-3',
  grade: 'IX',
  n: 3,
  title: 'Изучение движения тела по окружности',
  short: 'По окружности',
  goal: 'Найти скорость и центростремительное ускорение груза, который движется по окружности.',
  steps: [
    'Поставь штатив, груз, линейку и секундомер.',
    'Отведи груз на нужный радиус — прочитай его по линейке.',
    'Раскрути груз и дождись десяти оборотов: секундомер сам остановится.',
    'Запиши радиус $r$ и время $t$ десяти оборотов.',
    'Повтори для трёх радиусов. $T = \\frac{t}{10}$, $v = \\frac{2\\pi r}{T}$, $a = \\frac{4\\pi^2 r}{T^2}$.',
  ],
  equipment: [
    { title: 'Штатив с нитью' },
    { title: 'Груз', note: '100 г' },
    { title: 'Линейка', note: 'радиус 20–60 см' },
    { title: 'Секундомер', note: '0,01 с, десять оборотов' },
  ],
  initial: { placed: [], r: 0.4, settled: null },
  Bench: CircularBench,
  notebook: {
    columns: [
      { key: 'r', label: 'r', unit: 'м', digits: 2, tol: 0.01 },
      { key: 't', label: 't', unit: 'с', digits: 2, tol: 0.02 },
    ],
    derived: [
      { key: 'T', label: 'T', unit: 'с', digits: 2, formula: 'T = \\frac{t}{10}', calc: (v) => v.t / 10 },
      { key: 'v', label: 'v', unit: 'м/с', digits: 2, formula: 'v = \\frac{2\\pi r}{T}', calc: (v) => (v.T > 0 ? (2 * Math.PI * v.r) / v.T : null) },
      { key: 'a', label: 'a', unit: 'м/с^2', digits: 2, formula: 'a = \\frac{4\\pi^2 r}{T^2}', calc: (v) => (v.T > 0 ? (4 * Math.PI * Math.PI * v.r) / (v.T * v.T) : null) },
    ],
    result: {
      key: 'amean',
      label: '\\bar{a}',
      unit: 'м/с^2',
      digits: 2,
      formula: '\\bar{a}',
      calc: (rows) => (rows.length ? rows.reduce((sum, r) => sum + (r.a ?? 0), 0) / rows.length : null),
      truth: CIRCULAR.g,
      rel: 0.03,
    },
    minRows: 3,
    conclusion: 'центростремительное ускорение близко к 9,8 м/с² при любом радиусе.',
  },
  // Частая ошибка: в последней строке период не делят на десять оборотов.
  slip: (page: Page) => {
    if (!page.rows.length) return page;
    const rows = page.rows.map((r) => ({ ...r, values: { ...r.values } }));
    const last = rows[rows.length - 1].values;
    last.T = roundTo(last.t, 2);
    if (last.T > 0) {
      last.v = roundTo((2 * Math.PI * last.r) / last.T, 2);
      last.a = roundTo((4 * Math.PI * Math.PI * last.r) / (last.T * last.T), 2);
    }
    const result = roundTo(rows.reduce((sum, r) => sum + r.values.a, 0) / rows.length, 2);
    return { rows, result };
  },
};

function CircularBench({ state, setState, log, readOnly }: BenchProps<State>) {
  const svg = useRef<SVGSVGElement>(null);
  const has = (id: string) => state.placed.includes(id);
  const ready = has('stand') && has('load');
  const [mot, setMot] = useState<{ phase: Phase; t: number }>({ phase: 'hold', t: 0 });
  const [dragAt, setDragAt] = useState<{ x: number; y: number } | null>(null);
  const [hit, setHit] = useState(0);
  const stop = useRef(false);
  const amp = useShake(hit);
  const rPx = state.r * PX;
  const spinning = mot.phase === 'run';
  const limit = 10 * periodFor(state.r);
  const theta = spinning ? (mot.t / periodFor(state.r)) * 2 * Math.PI : 0;
  const rest = { x: C.x + rPx * Math.cos(theta), y: C.y + rPx * Math.sin(theta) };
  const ball = dragAt
    ? (() => {
        const dx = dragAt.x - C.x;
        const dy = dragAt.y - C.y;
        const d = Math.hypot(dx, dy) || 1;
        return { x: C.x + (dx / d) * rPx, y: C.y + (dy / d) * rPx };
      })()
    : rest;
  const turn = mot.phase === 'done' ? 10 : spinning ? Math.min(10, Math.floor(mot.t / periodFor(state.r)) + 1) : 0;

  useRun(spinning, (t) => {
    if (stop.current) return;
    if (t >= limit) {
      stop.current = true;
      setHit((n) => n + 1);
      buzz([8, 24, 12]);
      setMot({ phase: 'done', t: limit });
      const shown = tenShown(state.r);
      setState((st) => ({ ...st, settled: { r: st.r, t: shown, trial: `r=${st.r.toFixed(2)}` } }));
      return;
    }
    setMot({ phase: 'run', t });
  });

  useEffect(() => {
    if (!state.settled || !has('watch') || !has('ruler')) return;
    const row = state.settled;
    const timer = window.setTimeout(() => {
      log({ key: 'r', value: row.r, trial: row.trial });
      log({ key: 't', value: row.t, trial: row.trial });
    }, 600);
    return () => window.clearTimeout(timer);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [state.settled, state.placed]);

  const setR = (r: number) => setState((st) => ({ ...st, r: clamp(quantize(r, 0.05, 0.2), CIRCULAR.rMin, CIRCULAR.rMax) }));

  const release = () => {
    if (readOnly || !ready || spinning) return;
    stop.current = false;
    setMot({ phase: 'run', t: 0 });
    buzz(8);
  };

  const onPointer = useDrag(svg, {
    disabled: readOnly || !ready || spinning,
    start: (p) => Math.hypot(p.x - ball.x, p.y - ball.y) < 36,
    move: (p) => {
      setR(Math.hypot(p.x - C.x, p.y - C.y) / PX);
      setDragAt(p);
    },
    end: (p) => {
      setR(Math.hypot(p.x - C.x, p.y - C.y) / PX);
      setDragAt(null);
      buzz(10);
    },
    tap: () => release(),
  });

  let coach: string | null = null;
  if (!ready) coach = 'Поставь штатив и груз';
  else if (!has('ruler') || !has('watch')) coach = 'Поставь линейку и секундомер';
  else if (mot.phase === 'hold') coach = 'Отведи груз и раскрути';
  else if (mot.phase === 'done') coach = 'Запиши время десяти оборотов';

  const clock = mot.phase === 'done' ? tenShown(state.r) : mot.t;

  return (
    <>
      <LabStage ref={svg} viewBox="0 0 400 540" label="Груз на нити, вид сверху, линейка и секундомер" coach={coach} readOnly={readOnly}>
        <g onPointerDown={onPointer} data-phase={mot.phase}>
          <rect width={400} height={540} fill="transparent" />
          <text x={200} y={108} fontSize={12} fontWeight={700} fill="#8A6A2E" textAnchor="middle" pointerEvents="none">
            вид сверху
          </text>
          {has('watch') && <Stopwatch x={78} y={52} t={clock} running={spinning} />}
          <Turn x={300} y={52} n={turn} running={spinning} />
          {has('stand') && (
            <Shake amp={amp}>
              <circle cx={C.x} cy={C.y} r={rPx} fill="none" stroke="#C4A574" strokeWidth={1.4} strokeDasharray="3 5" pointerEvents="none" />
              {has('load') && <line x1={C.x} y1={C.y} x2={ball.x} y2={ball.y} stroke="#5B6470" strokeWidth={1.6} pointerEvents="none" />}
              <circle cx={C.x} cy={C.y} r={10} fill="#4A4F57" pointerEvents="none" />
              <circle cx={C.x} cy={C.y} r={4} fill="#7D8590" pointerEvents="none" />
              {has('load') && <Ball x={ball.x} y={ball.y} r={14} />}
              {has('load') && !spinning && (
                <Handle x={ball.x} y={ball.y} label="Радиус окружности" value={state.r} min={0.2} max={0.6} step={0.05} hit={26} disabled={readOnly} valueText={`${Math.round(state.r * 100)} см`} onChange={setR} />
              )}
              {has('ruler') && !spinning && <line x1={ball.x} x2={ball.x} y1={ball.y + 16} y2={386} stroke="#E5484D" strokeWidth={1.2} pointerEvents="none" />}
            </Shake>
          )}
          {has('ruler') && <Ruler x={C.x} y={392} length={0.6 * PX} spec={SPEC} unit="см" />}
        </g>
      </LabStage>
      <KitTray items={KIT} placed={state.placed} readOnly={readOnly} onToggle={(id) => setState((s) => ({ ...s, placed: toggle(s.placed, id) }))}>
        <Controls>
          <div className="chip-row" aria-label="Радиус">
            {RADII.map((r) => (
              <button key={r} type="button" aria-pressed={state.r === r} disabled={readOnly || spinning} onClick={() => setR(r)}>
                {Math.round(r * 100)} см
              </button>
            ))}
          </div>
          <button className="btn small" type="button" disabled={readOnly || !ready || spinning} onClick={release}>
            Раскрутить
          </button>
        </Controls>
      </KitTray>
    </>
  );
}

function Turn({ x, y, n, running }: { x: number; y: number; n: number; running: boolean }) {
  return (
    <g pointerEvents="none">
      <rect x={x - 36} y={y - 22} width={72} height={44} rx={10} fill="#F6EEDC" stroke="#E2D3B4" />
      <text x={x} y={y + 6} fontSize={20} fontWeight={800} fill="#23211E" textAnchor="middle">
        {n}/10
      </text>
      <circle cx={x + 28} cy={y - 16} r={4} fill={running ? '#FF5B3A' : '#C4A574'} />
    </g>
  );
}
