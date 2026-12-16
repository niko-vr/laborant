import { useEffect, useRef, useState } from 'react';
import { Stopwatch } from '../../instruments/Stopwatch';
import { Ruler } from '../../instruments/Ruler';
import { buzz, useDrag } from '../../input/drag';
import { Handle } from '../../input/Handle';
import { Controls, KitTray, LabStage, toggle } from '../kit';
import type { Page } from '../notebook';
import type { BenchProps, LabModule } from '../types';
import { useRun, useShake } from './anim';
import { along, projectSegment, roundTo } from './geom';
import { Ball, Groove, Legs, Pill, Shake } from './parts';
import { SEGMENT, TOTAL_PATH, cumulativeShown, lapsShown, pathAt, segmentSpeeds, timeAt } from './uneven.physics';

const A = { x: 46, y: 178 };
const B = { x: 358, y: 248 };
const FLOOR = 304;
const TAPE = { x: 46, y: 336, length: 312 };
const SPEC = { min: 0, max: 90, minor: 5, major: 30, mid: 10 };

type State = { placed: string[]; settled: { laps: number[] } | null };
type Phase = 'hold' | 'run' | 'done';

const KIT = [
  { id: 'chute', title: 'Желоб' },
  { id: 'ball', title: 'Шарик' },
  { id: 'watch', title: 'Секундомер' },
  { id: 'tape', title: 'Лента' },
];

const readyOf = (p: string[]) => p.includes('chute') && p.includes('ball');

export const UNEVEN: LabModule<State> = {
  id: 'vii-4',
  grade: 'VII',
  n: 4,
  title: 'Изучение неравномерного движения',
  short: 'Неравномерное',
  goal: 'Убедиться, что на равных отрезках желоба средняя скорость шарика растёт.',
  steps: [
    'Поставь желоб, шарик, секундомер и ленту.',
    'Подними шарик в начало желоба и отпусти.',
    'У каждой метки секундомер запоминает время отрезка $t$. Путь отрезка $s = 0{,}30$ м — по ленте.',
    'Посчитай скорость на отрезке $v = \\frac{s}{t}$.',
    'Сравни три скорости: к концу желоба шарик быстрее.',
  ],
  equipment: [
    { title: 'Желоб с делениями', note: 'три отрезка по 0,30 м' },
    { title: 'Шарик' },
    { title: 'Секундомер', note: '0,01 с, запоминает отрезки' },
    { title: 'Измерительная лента', note: '0–90 см' },
  ],
  initial: { placed: [], settled: null },
  Bench: UnevenBench,
  notebook: {
    trial: { label: 'отрезок' },
    columns: [
      { key: 's', label: 's', unit: 'м', digits: 2, tol: 0.01 },
      { key: 't', label: 't', unit: 'с', digits: 2, tol: 0.01 },
    ],
    derived: [{ key: 'v', label: 'v', unit: 'м/с', digits: 2, formula: 'v = \\frac{s}{t}', calc: (v) => (v.t > 0 ? v.s / v.t : null) }],
    result: {
      key: 'dv',
      label: 'v_3 - v_1',
      unit: 'м/с',
      digits: 2,
      formula: 'v_3 - v_1',
      calc: (rows) => (rows.length >= 2 ? rows[rows.length - 1].v - rows[0].v : null),
      truth: (() => {
        const v = segmentSpeeds([1, 2, 3].map((i) => timeAt(SEGMENT * i)));
        return v[2] - v[0];
      })(),
      rel: 0.08,
    },
    minRows: 3,
    conclusion: 'на равных отрезках скорость растёт — движение неравномерное.',
  },
  // Частая ошибка: в последней строке делят время на путь.
  slip: (page: Page) => {
    if (!page.rows.length) return page;
    const rows = page.rows.map((r) => ({ ...r, values: { ...r.values } }));
    const last = rows[rows.length - 1].values;
    if (!(last.s > 0)) return page;
    last.v = roundTo(last.t / last.s, 2);
    const result = roundTo(rows[rows.length - 1].values.v - rows[0].values.v, 2);
    return { rows, result };
  },
};

function UnevenBench({ state, setState, log, readOnly }: BenchProps<State>) {
  const svg = useRef<SVGSVGElement>(null);
  const has = (id: string) => state.placed.includes(id);
  const ready = readyOf(state.placed);
  const [mot, setMot] = useState<{ phase: Phase; s: number; t: number }>({ phase: 'hold', s: 0, t: 0 });
  const [hit, setHit] = useState(0);
  const stop = useRef(false);
  const s0 = useRef(0);
  const amp = useShake(hit);
  const fromTop = s0.current < 0.02;
  const lapNums = fromTop && mot.phase !== 'hold' ? lapsShown() : [];

  useRun(mot.phase === 'run', (t) => {
    if (stop.current) return;
    const s = s0.current + pathAt(t);
    if (s >= TOTAL_PATH) {
      stop.current = true;
      const tf = timeAt(Math.max(0.001, TOTAL_PATH - s0.current));
      setHit((n) => n + 1);
      buzz([10, 28, 14]);
      setMot({ phase: 'done', s: TOTAL_PATH, t: tf });
      if (s0.current < 0.02) setState((st) => ({ ...st, settled: { laps: lapsShown() } }));
      return;
    }
    setMot({ phase: 'run', s, t });
  });

  useEffect(() => {
    if (!state.settled || !has('watch') || !has('tape')) return;
    const saved = state.settled.laps;
    const timer = window.setTimeout(() => {
      saved.forEach((time, i) => {
        const trial = String(i + 1);
        log({ key: 's', value: SEGMENT, trial });
        log({ key: 't', value: time, trial });
      });
    }, 650);
    return () => window.clearTimeout(timer);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [state.settled, state.placed]);

  const placeAt = (s: number, phase: Phase) => {
    const next = Math.max(0, Math.min(TOTAL_PATH, s));
    s0.current = next;
    setMot({ phase, s: next, t: 0 });
  };

  const release = () => {
    if (readOnly || !ready || mot.phase === 'run' || mot.s > 0.03) return;
    stop.current = false;
    s0.current = 0;
    setMot({ phase: 'run', s: 0, t: 0 });
    buzz(8);
  };

  const ball = along(A, B, mot.s / TOTAL_PATH);
  const onPointer = useDrag(svg, {
    disabled: readOnly || !ready || mot.phase === 'run',
    start: (p) => Math.hypot(p.x - ball.x, p.y - ball.y) < 36,
    move: (p) => {
      const q = projectSegment(p, A, B);
      placeAt(q.t < 0.06 ? 0 : q.t * TOTAL_PATH, 'hold');
    },
    end: (p) => {
      const q = projectSegment(p, A, B);
      placeAt(q.t < 0.08 ? 0 : q.t * TOTAL_PATH, 'hold');
      if (q.t < 0.08) buzz(10);
    },
    tap: () => release(),
  });

  let coach: string | null = null;
  if (!ready) coach = 'Поставь желоб и шарик';
  else if (!has('watch')) coach = 'Поставь секундомер';
  else if (!has('tape')) coach = 'Положи ленту у желоба';
  else if (mot.phase === 'hold' && mot.s > 0.03) coach = 'Подними шарик в начало';
  else if (mot.phase === 'hold') coach = 'Отпусти шарик';
  else if (mot.phase === 'done') coach = 'Запиши три времени отрезков';

  const clock = mot.phase === 'done' && fromTop ? cumulativeShown()[2] : mot.phase === 'hold' ? 0 : mot.t;
  const passed = (i: number) => mot.s >= SEGMENT * (i + 1) - 0.001;

  return (
    <>
      <LabStage ref={svg} viewBox="0 0 400 540" label="Желоб с шариком, лента и секундомер" coach={coach} readOnly={readOnly}>
        <g onPointerDown={onPointer} data-phase={mot.phase}>
          <rect width={400} height={540} fill="transparent" />
          {has('chute') && (
            <Shake amp={amp}>
              <Legs x1={A.x} y1={A.y + 8} x2={B.x} y2={B.y + 8} floor={FLOOR} />
              <Groove x1={A.x} y1={A.y} x2={B.x} y2={B.y} />
              {[0, 1, 2, 3].map((i) => {
                const p = along(A, B, i / 3);
                return <line key={i} x1={p.x} x2={p.x} y1={p.y - 16} y2={p.y + 16} stroke="#23211E" strokeWidth={1.6} pointerEvents="none" />;
              })}
              {has('ball') && mot.phase !== 'run' && (
                <Handle x={ball.x} y={ball.y} label="Шарик на желобе" value={mot.s} min={0} max={TOTAL_PATH} step={0.3} hit={26} disabled={readOnly} onChange={(s) => placeAt(s < 0.08 ? 0 : s, 'hold')}>
                  <Ball x={ball.x} y={ball.y} />
                </Handle>
              )}
              {has('ball') && mot.phase === 'run' && <Ball x={ball.x} y={ball.y} />}
            </Shake>
          )}
          {has('tape') && <Ruler x={TAPE.x} y={TAPE.y} length={TAPE.length} spec={SPEC} unit="см" />}
          {lapNums.map((time, i) => {
            const p = along(A, B, (i + 1) / 3);
            return passed(i) ? <Pill key={i} x={p.x} y={124} text={`${time.toFixed(2).replace('.', ',')} с`} /> : null;
          })}
          {has('watch') && <Stopwatch x={78} y={56} t={clock} running={mot.phase === 'run'} />}
        </g>
      </LabStage>
      <KitTray items={KIT} placed={state.placed} readOnly={readOnly} onToggle={(id) => setState((s) => ({ ...s, placed: toggle(s.placed, id) }))}>
        <Controls>
          <button className="btn small ghost" disabled={readOnly || !ready || mot.phase === 'run'} onClick={() => placeAt(0, 'hold')}>
            К началу
          </button>
          <button className="btn small" disabled={readOnly || !ready || mot.phase === 'run' || mot.s > 0.03} onClick={release}>
            Отпустить
          </button>
        </Controls>
      </KitTray>
    </>
  );
}
