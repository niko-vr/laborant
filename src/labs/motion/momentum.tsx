import { useEffect, useRef, useState } from 'react';
import { Handle } from '../../input/Handle';
import { buzz, useDrag } from '../../input/drag';
import { Ruler } from '../../instruments/Ruler';
import { Stopwatch } from '../../instruments/Stopwatch';
import { Controls, KitTray, LabStage, toggle } from '../kit';
import type { Page } from '../notebook';
import type { BenchProps, LabModule } from '../types';
import { useRun, useShake } from './anim';
import { roundTo } from './geom';
import { Ball, Pill, Shake } from './parts';
import { SEGMENT, V1, afterSpeed, timesShown } from './momentum.physics';

const Y = 268;
const X0 = 48;
const PX = 300;
const MASSES = [0.1, 0.15, 0.2];
const X1 = X0;
const X2 = X0 + SEGMENT * PX;
const X3 = X0 + 2 * SEGMENT * PX;

type Phase = 'hold' | 'run' | 'done';
type Settled = { m1: number; m2: number; t1: number; t2: number; trial: string };
type State = { placed: string[]; m1: number; m2: number; settled: Settled | null };

const KIT = [
  { id: 'track', title: 'Желоб' },
  { id: 'balls', title: 'Шарики' },
  { id: 'watch', title: 'Секундомер' },
  { id: 'tape', title: 'Лента' },
];

const grams = (m: number) => `${Math.round(m * 1000)} г`;

export const MOMENTUM_LAB: LabModule<State> = {
  id: 'ix-11',
  grade: 'IX',
  n: 11,
  title: 'Проверка закона сохранения импульса',
  short: 'Импульс',
  goal: 'Проверить, что при сцеплении двух шариков суммарный импульс сохраняется.',
  steps: [
    'Поставь желоб, шарики, ленту и секундомер.',
    'Выбери массы. Участок до удара и после — по 0,50 м.',
    'Откати первый шарик к старту и отпусти.',
    'Запиши времена $t_1$ и $t_2$. Скорости $v = \\frac{0{,}50}{t}$.',
    'Сравни $p_1 = m_1 v_1$ и $p_2 = (m_1 + m_2) v_2$. Повтори с другими массами.',
  ],
  equipment: [
    { title: 'Желоб', note: 'два участка по 0,50 м' },
    { title: 'Два шарика', note: '100, 150 или 200 г' },
    { title: 'Секундомер', note: '0,01 с' },
    { title: 'Лента', note: '0–100 см' },
  ],
  initial: { placed: [], m1: 0.1, m2: 0.15, settled: null },
  Bench: MomentumBench,
  notebook: {
    columns: [
      { key: 'm1', label: 'm_1', unit: 'кг', digits: 2, tol: 0.01 },
      { key: 'm2', label: 'm_2', unit: 'кг', digits: 2, tol: 0.01 },
      { key: 't1', label: 't_1', unit: 'с', digits: 2, tol: 0.01 },
      { key: 't2', label: 't_2', unit: 'с', digits: 2, tol: 0.01 },
    ],
    derived: [
      { key: 'v1', label: 'v_1', unit: 'м/с', digits: 2, formula: 'v_1 = \\frac{0{,}50}{t_1}', calc: (v) => (v.t1 > 0 ? SEGMENT / v.t1 : null) },
      { key: 'v2', label: 'v_2', unit: 'м/с', digits: 2, formula: 'v_2 = \\frac{0{,}50}{t_2}', calc: (v) => (v.t2 > 0 ? SEGMENT / v.t2 : null) },
      { key: 'p1', label: 'p_1', unit: 'кг·м/с', digits: 3, formula: 'p_1 = m_1 v_1', calc: (v) => v.m1 * v.v1 },
      { key: 'p2', label: 'p_2', unit: 'кг·м/с', digits: 3, formula: 'p_2 = (m_1+m_2)v_2', calc: (v) => (v.m1 + v.m2) * v.v2 },
    ],
    result: {
      key: 'ratio',
      label: 'p_2/p_1',
      unit: '',
      digits: 2,
      formula: 'p_2/p_1',
      calc: (rows) => {
        const good = rows.filter((r) => r.p1 > 0 && Number.isFinite(r.p2));
        return good.length ? good.reduce((sum, r) => sum + r.p2 / r.p1, 0) / good.length : null;
      },
      truth: 1,
      rel: 0.05,
    },
    minRows: 3,
    conclusion: 'импульс до удара равен импульсу после сцепления.',
  },
  // Частая ошибка: для скорости после удара берут длину 0,65 м вместо участка 0,50 м.
  slip: (page: Page) => {
    if (!page.rows.length) return page;
    const rows = page.rows.map((r) => ({ ...r, values: { ...r.values } }));
    const last = rows[rows.length - 1].values;
    if (!(last.t2 > 0)) return page;
    last.v2 = roundTo(0.65 / last.t2, 2);
    last.p2 = roundTo((last.m1 + last.m2) * last.v2, 3);
    const result = roundTo(rows.reduce((sum, r) => sum + r.values.p2 / r.values.p1, 0) / rows.length, 2);
    return { rows, result };
  },
};

function MomentumBench({ state, setState, log, readOnly }: BenchProps<State>) {
  const svg = useRef<SVGSVGElement>(null);
  const has = (id: string) => state.placed.includes(id);
  const ready = has('track') && has('balls');
  const [mot, setMot] = useState<{ phase: Phase; t: number; x: number }>({ phase: 'hold', t: 0, x: X1 });
  const [hit, setHit] = useState(0);
  const stop = useRef(false);
  const bumped = useRef(false);
  const plan = useRef({ t1: 1, t2: 2.5, m1: 0.1, m2: 0.15 });
  const amp = useShake(hit);
  const shown = timesShown(plan.current.m1, plan.current.m2);
  const stuck = mot.phase !== 'hold' && mot.t >= plan.current.t1 - 1e-4;
  const x2 = stuck ? mot.x : X2;
  const x1 = stuck ? mot.x - 30 : mot.x;

  useRun(mot.phase === 'run', (t) => {
    if (stop.current) return;
    const { t1, t2, m1, m2 } = plan.current;
    if (t >= t1 + t2) {
      stop.current = true;
      setHit((n) => n + 1);
      buzz(10);
      setMot({ phase: 'done', t: t1 + t2, x: X3 });
      const times = timesShown(m1, m2);
      setState((st) => ({
        ...st,
        settled: { m1, m2, t1: times.t1, t2: times.t2, trial: `m=${m1.toFixed(2)}+${m2.toFixed(2)}` },
      }));
      return;
    }
    if (t >= t1) {
      if (!bumped.current) {
        bumped.current = true;
        setHit((n) => n + 1);
        buzz([16, 36, 18]);
      }
      const k = (t - t1) / t2;
      setMot({ phase: 'run', t, x: X2 + (X3 - X2) * k });
      return;
    }
    const contact = X2 - 30;
    setMot({ phase: 'run', t, x: X1 + (contact - X1) * (t / t1) });
  });

  useEffect(() => {
    if (!state.settled || !has('watch') || !has('tape')) return;
    const row = state.settled;
    const timer = window.setTimeout(() => {
      const trial = row.trial;
      log({ key: 'm1', value: row.m1, trial });
      log({ key: 'm2', value: row.m2, trial });
      log({ key: 't1', value: row.t1, trial });
      log({ key: 't2', value: row.t2, trial });
    }, 600);
    return () => window.clearTimeout(timer);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [state.settled, state.placed]);

  const home = () => setMot({ phase: 'hold', t: 0, x: X1 });

  const release = () => {
    if (readOnly || !ready || mot.phase === 'run' || Math.abs(mot.x - X1) > 8) return;
    plan.current = { t1: SEGMENT / V1, t2: SEGMENT / afterSpeed(state.m1, state.m2, V1), m1: state.m1, m2: state.m2 };
    stop.current = false;
    bumped.current = false;
    setMot({ phase: 'run', t: 0, x: X1 });
    buzz(8);
  };

  const onPointer = useDrag(svg, {
    disabled: readOnly || !ready || mot.phase === 'run',
    start: (p) => Math.hypot(p.x - x1, p.y - Y) < 34,
    move: (p) => setMot({ phase: 'hold', t: 0, x: Math.max(X1, Math.min(X2 - 36, p.x)) }),
    end: (p) => {
      const x = p.x < X1 + 24 ? X1 : Math.max(X1, Math.min(X2 - 36, p.x));
      setMot({ phase: 'hold', t: 0, x });
      if (x === X1) buzz(10);
    },
    tap: () => release(),
  });

  let coach: string | null = null;
  if (!ready) coach = 'Поставь желоб и шарики';
  else if (!has('watch') || !has('tape')) coach = 'Поставь секундомер и ленту';
  else if (mot.phase === 'done') coach = 'Запиши оба времени';
  else if (mot.phase !== 'run' && Math.abs(mot.x - X1) > 8) coach = 'Откати первый шарик к старту';
  else if (mot.phase !== 'run') coach = 'Отпусти первый шарик';

  const clock = mot.phase === 'hold' ? 0 : mot.t;
  const passed = mot.phase !== 'hold' && mot.t >= plan.current.t1;
  const finished = mot.phase === 'done';

  return (
    <>
      <LabStage ref={svg} viewBox="0 0 400 540" label="Желоб с двумя шариками, лента и секундомер" coach={coach} readOnly={readOnly}>
        <g onPointerDown={onPointer} data-phase={mot.phase}>
          <rect width={400} height={540} fill="transparent" />
          {has('watch') && <Stopwatch x={86} y={52} t={clock} running={mot.phase === 'run'} />}
          <Shake amp={amp}>
            {has('track') && (
              <g pointerEvents="none">
                <rect x={X0 - 18} y={Y + 16} width={X3 - X0 + 36} height={14} rx={4} fill="#C4A574" />
                <rect x={X0 - 10} y={Y - 8} width={X3 - X0 + 20} height={16} rx={8} fill="#E7C99A" stroke="#8A6A2E" />
                {[X1, X2, X3].map((x) => (
                  <line key={x} x1={x} x2={x} y1={Y - 26} y2={Y + 22} stroke="#23211E" strokeWidth={1.5} />
                ))}
              </g>
            )}
            {has('tape') && <Ruler x={X0} y={Y + 48} length={X3 - X0} spec={{ min: 0, max: 100, minor: 5, major: 50, mid: 10 }} unit="см" />}
            {has('balls') && ready && (
              <>
                <Ball x={x1} y={Y} r={14} />
                <Ball x={x2} y={Y} r={14} fill="#E0A070" stroke="#8A5A32" />
                {mot.phase !== 'run' && (
                  <Handle x={x1} y={Y} label="Первый шарик" value={mot.x} min={X1} max={X2} step={40} hit={26} disabled={readOnly} onChange={(x) => setMot({ phase: 'hold', t: 0, x: x < X1 + 20 ? X1 : x })} />
                )}
              </>
            )}
            {passed && <Pill x={X2} y={Y - 52} text={`${shown.t1.toFixed(2).replace('.', ',')} с`} />}
            {finished && <Pill x={X3} y={Y - 52} text={`${shown.t2.toFixed(2).replace('.', ',')} с`} />}
          </Shake>
          {has('balls') && (
            <g pointerEvents="none" fill="#23211E" fontSize={12} fontWeight={800}>
              <text x={24} y={168}>
                1 · {grams(state.m1)}
              </text>
              <text x={24} y={188}>
                2 · {grams(state.m2)}
              </text>
            </g>
          )}
        </g>
      </LabStage>
      <KitTray items={KIT} placed={state.placed} readOnly={readOnly} onToggle={(id) => setState((s) => ({ ...s, placed: toggle(s.placed, id) }))}>
        <Controls>
          <div className="chip-row" aria-label="Масса первого шарика">
            {MASSES.map((m) => (
              <button key={`a${m}`} type="button" aria-pressed={state.m1 === m} disabled={readOnly || mot.phase === 'run'} onClick={() => setState((s) => ({ ...s, m1: m }))}>
                1·{grams(m)}
              </button>
            ))}
          </div>
          <div className="chip-row" aria-label="Масса второго шарика">
            {MASSES.map((m) => (
              <button key={`b${m}`} type="button" aria-pressed={state.m2 === m} disabled={readOnly || mot.phase === 'run'} onClick={() => setState((s) => ({ ...s, m2: m }))}>
                2·{grams(m)}
              </button>
            ))}
          </div>
          <button className="btn small ghost" type="button" disabled={readOnly || !ready || mot.phase === 'run'} onClick={home}>
            К старту
          </button>
          <button className="btn small" type="button" disabled={readOnly || !ready || mot.phase === 'run' || Math.abs(mot.x - X1) > 8} onClick={release}>
            Отпустить
          </button>
        </Controls>
      </KitTray>
    </>
  );
}
