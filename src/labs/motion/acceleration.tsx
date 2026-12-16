import { useEffect, useRef, useState } from 'react';
import { Handle } from '../../input/Handle';
import { buzz, useDrag } from '../../input/drag';
import { Ruler } from '../../instruments/Ruler';
import { Stopwatch } from '../../instruments/Stopwatch';
import { Controls, KitTray, LabStage, toggle } from '../kit';
import type { Page } from '../notebook';
import type { BenchProps, LabModule } from '../types';
import { useRun, useShake } from './anim';
import { accelerationOf, timeShown } from './acceleration.physics';
import { along, projectSegment, roundTo } from './geom';
import { Ball, Groove, Legs, Shake } from './parts';

const A = { x: 36, y: 156 };
const B = { x: 364, y: 238 };
const PATH = 1.2;
const GATES = [0.6, 0.9, 1.2];
const FLOOR = 292;
const TAPE = { x: 36, y: 328, length: 328 };
const SPEC = { min: 0, max: 120, minor: 5, major: 20, mid: 10 };

type Phase = 'hold' | 'run' | 'done';
type Settled = { s: number; t: number; trial: string };
type State = { placed: string[]; gate: number; settled: Settled | null };

const KIT = [
  { id: 'chute', title: 'Желоб' },
  { id: 'ball', title: 'Шарик' },
  { id: 'watch', title: 'Секундомер' },
  { id: 'tape', title: 'Лента' },
];

const gatePoint = (s: number) => along(A, B, s / PATH);

export const ACCELERATION: LabModule<State> = {
  id: 'ix-2',
  grade: 'IX',
  n: 2,
  title: 'Измерение ускорения при равноускоренном движении тела',
  short: 'Ускорение',
  goal: 'Измерить ускорение шарика на наклонном желобе и убедиться, что оно одно и то же на разных путях.',
  steps: [
    'Поставь желоб, шарик, секундомер и ленту. Угол желоба 14°.',
    'Поставь метку на 0,60 м, подними шарик в начало и отпусти.',
    'Секундомер остановится у метки. Запиши путь $s$ и время $t$.',
    'Повтори для 0,90 м и 1,20 м.',
    'Для каждого опыта найди $a = \\frac{2s}{t^2}$ и среднее.',
  ],
  equipment: [
    { title: 'Наклонный желоб', note: 'угол 14°' },
    { title: 'Шарик' },
    { title: 'Секундомер', note: '0,01 с' },
    { title: 'Измерительная лента', note: '0–120 см' },
  ],
  initial: { placed: [], gate: 0.6, settled: null },
  Bench: AccelBench,
  notebook: {
    columns: [
      { key: 's', label: 's', unit: 'м', digits: 2, tol: 0.01 },
      { key: 't', label: 't', unit: 'с', digits: 2, tol: 0.01 },
    ],
    derived: [{ key: 'a', label: 'a', unit: 'м/с^2', digits: 2, formula: 'a = \\frac{2s}{t^2}', calc: (v) => (v.t > 0 ? (2 * v.s) / (v.t * v.t) : null) }],
    result: {
      key: 'amean',
      label: '\\bar{a}',
      unit: 'м/с^2',
      digits: 2,
      formula: '\\bar{a} = \\frac{a_1 + a_2 + a_3}{3}',
      calc: (rows) => (rows.length ? rows.reduce((sum, r) => sum + (r.a ?? 0), 0) / rows.length : null),
      truth: accelerationOf(),
      rel: 0.06,
    },
    minRows: 3,
    conclusion: 'ускорение на желобе одно и то же для разных путей, около 2,4 м/с².',
  },
  // Частая ошибка: в последней строке забыли двойку в a = 2s/t².
  slip: (page: Page) => {
    if (!page.rows.length) return page;
    const rows = page.rows.map((r) => ({ ...r, values: { ...r.values } }));
    const last = rows[rows.length - 1].values;
    if (!(last.t > 0)) return page;
    last.a = roundTo(last.s / (last.t * last.t), 2);
    const result = roundTo(rows.reduce((sum, r) => sum + r.values.a, 0) / rows.length, 2);
    return { rows, result };
  },
};

function AccelBench({ state, setState, log, readOnly }: BenchProps<State>) {
  const svg = useRef<SVGSVGElement>(null);
  const has = (id: string) => state.placed.includes(id);
  const ready = has('chute') && has('ball');
  const [mot, setMot] = useState<{ phase: Phase; s: number; t: number }>({ phase: 'hold', s: 0, t: 0 });
  const [dragGate, setDragGate] = useState<number | null>(null);
  const [hit, setHit] = useState(0);
  const stop = useRef(false);
  const amp = useShake(hit);
  const gate = dragGate ?? state.gate;

  useRun(mot.phase === 'run', (t) => {
    if (stop.current) return;
    const end = state.gate;
    const s = 0.5 * accelerationOf() * t * t;
    if (s >= end) {
      stop.current = true;
      setHit((n) => n + 1);
      buzz([12, 30, 16]);
      setMot({ phase: 'done', s: end, t: timeShown(end) });
      setState((st) => ({ ...st, settled: { s: end, t: timeShown(end), trial: `s=${end.toFixed(1)}` } }));
      return;
    }
    setMot({ phase: 'run', s, t });
  });

  useEffect(() => {
    if (!state.settled || !has('watch') || !has('tape')) return;
    const row = state.settled;
    const timer = window.setTimeout(() => {
      log({ key: 's', value: row.s, trial: row.trial });
      log({ key: 't', value: row.t, trial: row.trial });
    }, 600);
    return () => window.clearTimeout(timer);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [state.settled, state.placed]);

  const release = () => {
    if (readOnly || !ready || mot.phase === 'run' || mot.s > 0.02) return;
    stop.current = false;
    setMot({ phase: 'run', s: 0, t: 0 });
    buzz(8);
  };

  const ball = gatePoint(mot.s);
  const flag = gatePoint(gate);
  const onPointer = useDrag<'ball' | 'flag'>(svg, {
    disabled: readOnly || !ready || mot.phase === 'run',
    start: (p) => {
      if (Math.hypot(p.x - ball.x, p.y - ball.y) < 34) return 'ball';
      if (Math.hypot(p.x - flag.x, p.y - flag.y) < 34) return 'flag';
      return false;
    },
    move: (p, what) => {
      const q = projectSegment(p, A, B);
      if (what === 'ball') setMot({ phase: 'hold', s: q.t < 0.05 ? 0 : q.t * PATH, t: 0 });
      else setDragGate(nearestGate(q.t * PATH));
    },
    end: (p, what) => {
      const q = projectSegment(p, A, B);
      if (what === 'ball') {
        setMot({ phase: 'hold', s: q.t < 0.06 ? 0 : q.t * PATH, t: 0 });
        if (q.t < 0.06) buzz(10);
      } else {
        const g = nearestGate(q.t * PATH);
        setState((st) => ({ ...st, gate: g }));
        setDragGate(null);
        buzz(10);
      }
    },
    tap: (_, what) => {
      if (what === 'ball') release();
    },
  });

  let coach: string | null = null;
  if (!ready) coach = 'Поставь желоб и шарик';
  else if (!has('watch') || !has('tape')) coach = 'Поставь секундомер и ленту';
  else if (mot.phase === 'hold' && mot.s > 0.02) coach = 'Подними шарик в начало';
  else if (mot.phase === 'hold') coach = 'Отпусти шарик до метки';
  else if (mot.phase === 'done') coach = 'Запиши время и смени метку';

  const clock = mot.phase === 'hold' ? 0 : mot.t;

  return (
    <>
      <LabStage ref={svg} viewBox="0 0 400 540" label="Наклонный желоб, шарик, метка и секундомер" coach={coach} readOnly={readOnly}>
        <g onPointerDown={onPointer} data-phase={mot.phase}>
          <rect width={400} height={540} fill="transparent" />
          <text x={200} y={118} fontSize={13} fontWeight={800} fill="#8A6A2E" textAnchor="middle" pointerEvents="none">
            14°
          </text>
          {has('chute') && (
            <Shake amp={amp}>
              <Legs x1={A.x} y1={A.y + 10} x2={B.x} y2={B.y + 10} floor={FLOOR} />
              <Groove x1={A.x} y1={A.y} x2={B.x} y2={B.y} width={18} />
              <Flag x={flag.x} y={flag.y} hot={dragGate !== null} />
              {has('ball') && <Ball x={ball.x} y={ball.y} />}
              {mot.phase !== 'run' && (
                <>
                  <Handle x={ball.x} y={ball.y} label="Шарик" value={mot.s} min={0} max={PATH} step={0.3} hit={26} disabled={readOnly || !has('ball')} onChange={(s) => setMot({ phase: 'hold', s: s < 0.05 ? 0 : s, t: 0 })} />
                  <Handle
                    x={flag.x}
                    y={flag.y}
                    label="Метка пути"
                    value={state.gate}
                    min={0.6}
                    max={1.2}
                    step={0.3}
                    hit={26}
                    disabled={readOnly}
                    valueText={`${state.gate.toFixed(1).replace('.', ',')} м`}
                    onChange={(s) => setState((st) => ({ ...st, gate: nearestGate(s) }))}
                  />
                </>
              )}
            </Shake>
          )}
          {has('tape') && <Ruler x={TAPE.x} y={TAPE.y} length={TAPE.length} spec={SPEC} unit="см" />}
          {has('watch') && <Stopwatch x={86} y={52} t={clock} running={mot.phase === 'run'} />}
        </g>
      </LabStage>
      <KitTray items={KIT} placed={state.placed} readOnly={readOnly} onToggle={(id) => setState((s) => ({ ...s, placed: toggle(s.placed, id) }))}>
        <Controls>
          <div className="chip-row" aria-label="Путь до метки">
            {GATES.map((g) => (
              <button key={g} type="button" aria-pressed={state.gate === g} disabled={readOnly || mot.phase === 'run'} onClick={() => setState((s) => ({ ...s, gate: g }))}>
                {g.toFixed(2).replace('.', ',')} м
              </button>
            ))}
          </div>
          <button className="btn small ghost" type="button" disabled={readOnly || !ready || mot.phase === 'run'} onClick={() => setMot({ phase: 'hold', s: 0, t: 0 })}>
            К началу
          </button>
          <button className="btn small" type="button" disabled={readOnly || !ready || mot.phase === 'run' || mot.s > 0.02} onClick={release}>
            Отпустить
          </button>
        </Controls>
      </KitTray>
    </>
  );
}

function nearestGate(s: number) {
  return GATES.reduce((best, g) => (Math.abs(g - s) < Math.abs(best - s) ? g : best), GATES[0]);
}

function Flag({ x, y, hot }: { x: number; y: number; hot?: boolean }) {
  return (
    <g pointerEvents="none">
      <line x1={x} x2={x} y1={y - 28} y2={y + 18} stroke={hot ? '#FF5B3A' : '#23211E'} strokeWidth={2} />
      <path d={`M${x} ${y - 28} h18 l-6 7 l6 7 h-18 z`} fill="#FF5B3A" />
    </g>
  );
}
