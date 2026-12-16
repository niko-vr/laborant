import { useEffect, useRef, useState } from 'react';
import { Handle } from '../../input/Handle';
import { buzz, clamp, useDrag } from '../../input/drag';
import { Stopwatch } from '../../instruments/Stopwatch';
import { Controls, KitTray, LabStage, toggle } from '../kit';
import type { Page } from '../notebook';
import type { BenchProps, LabModule } from '../types';
import { useRun, useShake } from './anim';
import { along, projectSegment, roundTo } from './geom';
import { Ball, Groove, Shake, WoodScale } from './parts';
import { BALL_MASS, G, HEIGHTS, INCLINE_LENGTH, descentTime, timeShown } from './energy.physics';

const FOOT = { x: 324, y: 428 };
const LPX = 248;

type Phase = 'hold' | 'run' | 'done';
type Settled = { h: number; t: number; trial: string };
type State = { placed: string[]; h: number; settled: Settled | null };

const KIT = [
  { id: 'plane', title: 'Плоскость' },
  { id: 'ball', title: 'Шарик' },
  { id: 'watch', title: 'Секундомер' },
  { id: 'ruler', title: 'Линейка' },
];

const nearestH = (h: number) => HEIGHTS.reduce((best, x) => (Math.abs(x - h) < Math.abs(best - h) ? x : best), HEIGHTS[1]);

function geom(h: number) {
  const rise = LPX * (h / INCLINE_LENGTH);
  const run = Math.sqrt(Math.max(1, LPX * LPX - rise * rise));
  return { top: { x: FOOT.x - run, y: FOOT.y - rise }, foot: FOOT };
}

export const ENERGY_LAB: LabModule<State> = {
  id: 'ix-12',
  grade: 'IX',
  n: 12,
  title: 'Проверка закона сохранения механической энергии',
  short: 'Энергия',
  goal: 'Проверить, что потенциальная энергия шарика на высоте переходит в кинетическую у нижнего края.',
  steps: [
    'Поставь плоскость, шарик, линейку и секундомер. Длина плоскости $L = 0{,}60$ м, масса шарика $m = 50$ г.',
    'Подними верхний край на выбранную высоту и прочитай $h$ по линейке.',
    'Поставь шарик наверх и отпусти. Секундомер измерит время всего спуска.',
    'Скорость внизу $v = \\frac{2L}{t}$. Энергии $E_п = mgh$ и $E_к = \\frac{mv^2}{2}$. Прими $g = 9{,}81$ Н/кг.',
    'Повтори для трёх высот и сравни энергии.',
  ],
  equipment: [
    { title: 'Наклонная плоскость', note: 'длина 0,60 м' },
    { title: 'Шарик', note: '50 г' },
    { title: 'Линейка', note: 'высота верхнего края' },
    { title: 'Секундомер', note: '0,01 с' },
  ],
  initial: { placed: [], h: 0.2, settled: null },
  Bench: EnergyBench,
  notebook: {
    columns: [
      { key: 'h', label: 'h', unit: 'м', digits: 2, tol: 0.01 },
      { key: 't', label: 't', unit: 'с', digits: 2, tol: 0.01 },
    ],
    derived: [
      { key: 'v', label: 'v', unit: 'м/с', digits: 2, formula: 'v = \\frac{2L}{t}', calc: (v) => (v.t > 0 ? (2 * INCLINE_LENGTH) / v.t : null) },
      { key: 'Ep', label: 'E_п', unit: 'Дж', digits: 3, formula: 'E_п = mgh', calc: (v) => BALL_MASS * G * v.h },
      { key: 'Ek', label: 'E_к', unit: 'Дж', digits: 3, formula: 'E_к = \\frac{mv^2}{2}', calc: (v) => (BALL_MASS * v.v * v.v) / 2 },
    ],
    result: {
      key: 'ratio',
      label: 'E_к/E_п',
      unit: '',
      digits: 2,
      formula: 'E_к/E_п',
      calc: (rows) => {
        const good = rows.filter((r) => r.Ep > 0 && Number.isFinite(r.Ek));
        return good.length ? good.reduce((sum, r) => sum + r.Ek / r.Ep, 0) / good.length : null;
      },
      truth: 1,
      rel: 0.05,
    },
    minRows: 3,
    conclusion: 'у нижнего края кинетическая энергия равна потенциальной наверху.',
  },
  // Частая ошибка: в потенциальную энергию подставляют длину плоскости вместо высоты.
  slip: (page: Page) => {
    if (!page.rows.length) return page;
    const rows = page.rows.map((r) => ({ ...r, values: { ...r.values } }));
    const last = rows[rows.length - 1].values;
    last.Ep = roundTo(BALL_MASS * G * INCLINE_LENGTH, 3);
    const result = roundTo(rows.reduce((sum, r) => sum + r.values.Ek / r.values.Ep, 0) / rows.length, 2);
    return { rows, result };
  },
};

function EnergyBench({ state, setState, log, readOnly }: BenchProps<State>) {
  const svg = useRef<SVGSVGElement>(null);
  const has = (id: string) => state.placed.includes(id);
  const ready = has('plane') && has('ball');
  const [mot, setMot] = useState<{ phase: Phase; u: number; t: number }>({ phase: 'hold', u: 0, t: 0 });
  const [dragH, setDragH] = useState<number | null>(null);
  const [hit, setHit] = useState(0);
  const stop = useRef(false);
  const runH = useRef(state.h);
  const amp = useShake(hit);
  const h = dragH ?? state.h;
  const board = geom(mot.phase === 'hold' ? h : runH.current);
  const ball = along(board.top, board.foot, mot.u);
  const ballP = { x: ball.x, y: ball.y - 12 };
  const clampP = { x: board.top.x - 30, y: board.top.y };

  useRun(mot.phase === 'run', (t) => {
    if (stop.current) return;
    const total = descentTime(INCLINE_LENGTH, runH.current) ?? 0.6;
    if (t >= total) {
      stop.current = true;
      setHit((n) => n + 1);
      buzz([12, 30, 16]);
      const shown = timeShown(runH.current);
      setMot({ phase: 'done', u: 1, t: shown });
      setState((st) => ({ ...st, settled: { h: runH.current, t: shown, trial: `h=${runH.current.toFixed(2)}` } }));
      return;
    }
    setMot({ phase: 'run', u: Math.min(1, (t / total) ** 2), t });
  });

  useEffect(() => {
    if (!state.settled || !has('watch') || !has('ruler')) return;
    const row = state.settled;
    const timer = window.setTimeout(() => {
      log({ key: 'h', value: row.h, trial: row.trial });
      log({ key: 't', value: row.t, trial: row.trial });
    }, 550);
    return () => window.clearTimeout(timer);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [state.settled, state.placed]);

  const home = () => setMot({ phase: 'hold', u: 0, t: 0 });

  const release = () => {
    if (readOnly || !ready || mot.phase === 'run' || mot.u > 0.03) return;
    runH.current = state.h;
    stop.current = false;
    setMot({ phase: 'run', u: 0, t: 0 });
    buzz(8);
  };

  const onPointer = useDrag<'ball' | 'clamp'>(svg, {
    disabled: readOnly || !ready || mot.phase === 'run',
    start: (p) => {
      const db = Math.hypot(p.x - ballP.x, p.y - ballP.y);
      const dc = Math.hypot(p.x - clampP.x, p.y - clampP.y);
      if (db < 32 && db <= dc) return 'ball';
      if (dc < 32) return 'clamp';
      return false;
    },
    move: (p, what) => {
      if (what === 'ball') {
        const q = projectSegment(p, board.top, board.foot);
        setMot({ phase: 'hold', u: q.t < 0.06 ? 0 : q.t, t: 0 });
      } else {
        setDragH(clamp((FOOT.y - p.y) / (LPX / INCLINE_LENGTH), HEIGHTS[0], HEIGHTS[2]));
      }
    },
    end: (p, what) => {
      if (what === 'ball') {
        const q = projectSegment(p, board.top, board.foot);
        setMot({ phase: 'hold', u: q.t < 0.08 ? 0 : q.t, t: 0 });
        if (q.t < 0.08) buzz(10);
      } else {
        const next = nearestH(clamp((FOOT.y - p.y) / (LPX / INCLINE_LENGTH), HEIGHTS[0], HEIGHTS[2]));
        setState((st) => ({ ...st, h: next }));
        setDragH(null);
        setMot({ phase: 'hold', u: 0, t: 0 });
        buzz(10);
      }
    },
    tap: (_, what) => {
      if (what === 'ball') release();
    },
  });

  let coach: string | null = null;
  if (!ready) coach = 'Поставь плоскость и шарик';
  else if (!has('ruler') || !has('watch')) coach = 'Поставь линейку и секундомер';
  else if (mot.phase !== 'run' && mot.u > 0.03) coach = 'Подними шарик наверх';
  else if (mot.phase !== 'run') coach = 'Выбери высоту и отпусти';
  else coach = null;
  if (mot.phase === 'done') coach = 'Запиши высоту и время';

  const rulerLen = (0.4 * LPX) / INCLINE_LENGTH;
  const clock = mot.phase === 'hold' ? 0 : mot.t;

  return (
    <>
      <LabStage ref={svg} viewBox="0 0 400 540" label="Наклонная плоскость, шарик, линейка и секундомер" coach={coach} readOnly={readOnly}>
        <g onPointerDown={onPointer} data-phase={mot.phase}>
          <rect width={400} height={540} fill="transparent" />
          {has('watch') && <Stopwatch x={312} y={52} t={clock} running={mot.phase === 'run'} />}
          {has('ruler') && <WoodScale x={22} y={FOOT.y - rulerLen} length={rulerLen} spec={{ min: 0, max: 40, minor: 2, major: 10, mid: 5 }} vertical reverse />}
          <Shake amp={amp}>
            <line x1={70} x2={360} y1={FOOT.y + 16} y2={FOOT.y + 16} stroke="#C4A574" strokeWidth={6} strokeLinecap="round" pointerEvents="none" />
            {has('plane') && (
              <>
                <rect x={board.top.x - 8} y={168} width={8} height={Math.max(12, board.top.y - 168)} fill="#7D8590" pointerEvents="none" />
                <rect x={clampP.x - 9} y={clampP.y - 9} width={18} height={18} rx={4} fill="#5B6470" pointerEvents="none" />
                <Groove x1={board.top.x} y1={board.top.y} x2={board.foot.x} y2={board.foot.y} width={18} />
                <text x={(board.top.x + board.foot.x) / 2} y={(board.top.y + board.foot.y) / 2 - 18} fontSize={12} fontWeight={800} fill="#8A6A2E" textAnchor="middle" pointerEvents="none">
                  0,60 м
                </text>
                {mot.phase !== 'run' && (
                  <Handle x={clampP.x} y={clampP.y} label="Высота плоскости" value={state.h} min={0.1} max={0.3} step={0.1} hit={26} disabled={readOnly} valueText={`${Math.round(state.h * 100)} см`} onChange={(v) => setState((st) => ({ ...st, h: nearestH(v) }))} />
                )}
              </>
            )}
            {has('ball') && ready && <Ball x={ballP.x} y={ballP.y} r={12} />}
            {has('ball') && ready && mot.phase !== 'run' && (
              <Handle x={ballP.x} y={ballP.y} label="Шарик" value={mot.u} min={0} max={1} step={0.25} hit={26} disabled={readOnly} onChange={(u) => setMot({ phase: 'hold', u: u < 0.08 ? 0 : u, t: 0 })} />
            )}
          </Shake>
        </g>
      </LabStage>
      <KitTray items={KIT} placed={state.placed} readOnly={readOnly} onToggle={(id) => setState((s) => ({ ...s, placed: toggle(s.placed, id) }))}>
        <Controls>
          <div className="chip-row" aria-label="Высота">
            {HEIGHTS.map((x) => (
              <button key={x} type="button" aria-pressed={state.h === x} disabled={readOnly || mot.phase === 'run'} onClick={() => { setState((s) => ({ ...s, h: x })); home(); }}>
                {Math.round(x * 100)} см
              </button>
            ))}
          </div>
          <button className="btn small ghost" type="button" disabled={readOnly || !ready || mot.phase === 'run'} onClick={home}>
            Наверх
          </button>
          <button className="btn small" type="button" disabled={readOnly || !ready || mot.phase === 'run' || mot.u > 0.03} onClick={release}>
            Отпустить
          </button>
        </Controls>
      </KitTray>
    </>
  );
}
