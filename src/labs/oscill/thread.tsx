import { useEffect, useRef, useState } from 'react';
import { buzz, clamp, useDrag } from '../../input/drag';
import { Handle } from '../../input/Handle';
import { Controls, KitTray, LabStage, toggle } from '../kit';
import type { Page } from '../notebook';
import type { BenchProps, LabModule } from '../types';
import { useLabClock } from './oscillator';
import { Bob, Clamp, Retort, WatchBlock } from './parts';

/** Местное g установки, м/с². Нить его не измеряет — период от массы не зависит. */
export const G = 9.81;
export const LENGTH = 1;
export const MASSES = [0.05, 0.1, 0.2] as const;
export const TURNS = 10;

export const periodFor = (length = LENGTH, g = G) => 2 * Math.PI * Math.sqrt(length / g);
export const omegaFor = (length = LENGTH, g = G) => Math.sqrt(g / length);

const PIVOT = { x: 206, y: 84 };
const LEN = 286;
const AMAX = 0.28;
const AIM = 0.22;
const ROD = 318;
const RACK = [
  { mass: 0.05, x: 46, y: 438 },
  { mass: 0.1, x: 102, y: 438 },
  { mass: 0.2, x: 158, y: 438 },
];

const massLabel = (m: number) => `${Math.round(m * 1000)} г`;
const bobR = (m: number) => 14 + m * 48;

type State = { placed: string[]; mass: number };

const KIT = [
  { id: 'stand', title: 'Штатив с нитью' },
  { id: 'weights', title: 'Грузы' },
  { id: 'watch', title: 'Секундомер' },
];

function ThreadBench({ state, setState, log, readOnly }: BenchProps<State>) {
  const svg = useRef<SVGSVGElement>(null);
  const clock = useLabClock(omegaFor(), 'pendulum');
  const [ghost, setGhost] = useState<{ x: number; y: number; mass: number; hot: boolean } | null>(null);
  const { snap } = clock;
  const has = (id: string) => state.placed.includes(id);
  const ready = has('stand') && state.mass > 0;
  const ang = ready && snap.pose !== 'rest' ? snap.x : 0;
  const bob = { x: PIVOT.x + LEN * Math.sin(ang), y: PIVOT.y + LEN * Math.cos(ang) };
  const r = bobR(state.mass || 0.05);

  const setMass = (m: number) => {
    clock.rest();
    setState((s) => ({ ...s, mass: m }));
    buzz(10);
  };

  useEffect(() => {
    if (readOnly) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.code !== 'Space') return;
      const tag = (e.target as HTMLElement | null)?.tagName;
      if (tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'BUTTON' || tag === 'A') return;
      e.preventDefault();
      if (has('watch')) clock.toggleWatch();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [readOnly, clock.toggleWatch, state.placed]);

  const mark = !snap.running && snap.stopped ? `${snap.t.toFixed(3)}:${snap.count}:${state.mass}` : '';
  useEffect(() => {
    if (!mark || !has('watch') || !has('stand') || state.mass <= 0) return;
    const trial = `m=${state.mass.toFixed(3)}`;
    const t = snap.t;
    const mass = state.mass;
    const id = window.setTimeout(() => {
      log({ key: 'm', value: mass, trial });
      log({ key: 't', value: t, trial });
    }, 500);
    return () => window.clearTimeout(id);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [mark]);

  const onPointer = useDrag(svg, {
    disabled: readOnly,
    start: (p) => {
      if (has('weights')) {
        const rack = RACK.find((w) => state.mass !== w.mass && Math.hypot(p.x - w.x, p.y - w.y) < 34);
        if (rack) return { what: 'rack' as const, mass: rack.mass };
      }
      if (ready && Math.hypot(p.x - bob.x, p.y - bob.y) < Math.max(36, r + 12)) return { what: 'bob' as const, mass: state.mass };
      return false;
    },
    move: (p, ctx) => {
      if (ctx.what === 'bob') {
        const angNow = Math.atan2(p.x - PIVOT.x, p.y - PIVOT.y);
        clock.setAim(clamp(angNow, -AMAX, AMAX));
      } else {
        const hot = has('stand') && Math.hypot(p.x - PIVOT.x, p.y - (PIVOT.y + LEN)) < 70;
        setGhost({ x: p.x, y: p.y, mass: ctx.mass, hot });
      }
    },
    end: (p, ctx) => {
      if (ctx.what === 'rack') {
        if (has('stand') && Math.hypot(p.x - PIVOT.x, p.y - (PIVOT.y + LEN)) < 70) setMass(ctx.mass);
        setGhost(null);
      } else clock.release();
    },
    tap: (_p, ctx) => {
      if (ctx.what === 'rack' && has('stand')) setMass(ctx.mass);
      else if (snap.pose === 'held') clock.release();
      else clock.hold(AIM);
    },
  });

  let coach: string | null = null;
  if (!has('stand')) coach = 'Поставь штатив с нитью';
  else if (!has('weights')) coach = 'Возьми набор грузов';
  else if (!state.mass) coach = 'Подвесь груз на нить';
  else if (!has('watch')) coach = 'Поставь секундомер';
  else if (snap.pose === 'rest' && !snap.running) coach = 'Отклони груз в сторону';
  else if (snap.pose === 'held') coach = 'Отпусти и пусти секундомер';
  else if (!snap.running) coach = 'Пусти секундомер';
  else if (snap.count < TURNS) coach = 'Считай до десяти и останови';
  else coach = 'Десять есть — останови';

  return (
    <>
      <LabStage ref={svg} viewBox="0 0 400 540" label="Груз на нити, штатив и секундомер" coach={coach} readOnly={readOnly}>
        <g onPointerDown={onPointer} data-pose={snap.pose}>
          <rect width={400} height={540} fill="transparent" />
          {has('stand') && (
            <>
              <Retort rodX={ROD} armY={PIVOT.y} x1={ROD} x2={PIVOT.x} />
              <Clamp x={PIVOT.x} y={PIVOT.y} />
              <text x={PIVOT.x - 28} y={PIVOT.y - 16} fontSize={12} fontWeight={800} fill="#5B6470">
                1 м
              </text>
              <line x1={PIVOT.x} y1={PIVOT.y + 8} x2={ready ? bob.x : PIVOT.x} y2={ready ? bob.y : PIVOT.y + LEN} stroke="#23211E" strokeWidth={1.6} pointerEvents="none" />
              {ready ? (
                <>
                  <Bob x={bob.x} y={bob.y} r={r} />
                  <text x={bob.x} y={bob.y + r + 14} fontSize={12} fontWeight={800} textAnchor="middle" fill="#23211E" pointerEvents="none">
                    {massLabel(state.mass)}
                  </text>
                </>
              ) : (
                <circle cx={PIVOT.x} cy={PIVOT.y + LEN} r={7} fill="none" stroke="#5B6470" strokeWidth={1.6} pointerEvents="none" />
              )}
              {ready && (
                <Handle
                  x={bob.x}
                  y={bob.y}
                  label="Груз на нити"
                  value={Math.round((ang * 180) / Math.PI)}
                  min={-16}
                  max={16}
                  step={2}
                  valueText={snap.pose === 'swing' ? 'качается' : 'отклонение груза'}
                  disabled={readOnly}
                  onChange={(deg) => clock.hold((deg * Math.PI) / 180)}
                  hit={Math.max(26, r)}
                />
              )}
            </>
          )}
          {has('weights') && (
            <>
              <rect x={22} y={454} width={156} height={8} rx={3} fill="#8A6A2E" pointerEvents="none" />
              {RACK.filter((w) => w.mass !== state.mass && w.mass !== ghost?.mass).map((w) => (
                <g key={w.mass}>
                  <Bob x={w.x} y={w.y} r={16} fill="#C5CED6" />
                  <text x={w.x} y={w.y - 22} fontSize={11} fontWeight={800} textAnchor="middle" fill="#23211E" pointerEvents="none">
                    {massLabel(w.mass)}
                  </text>
                </g>
              ))}
            </>
          )}
          {has('watch') && <WatchBlock x={78} y={86} t={snap.t} running={snap.running} count={snap.count} />}
          {ghost && <Bob x={ghost.x} y={ghost.y} r={16} label={massLabel(ghost.mass)} fill={ghost.hot ? '#FFB199' : '#C5CED6'} />}
        </g>
      </LabStage>
      <KitTray
        items={KIT}
        placed={state.placed}
        readOnly={readOnly}
        onToggle={(id) => {
          if (state.placed.includes(id) && (id === 'stand' || id === 'weights')) clock.rest();
          setState((s) => {
            const placed = toggle(s.placed, id);
            const keep = placed.includes('stand') && placed.includes('weights');
            return { ...s, placed, mass: keep ? s.mass : 0 };
          });
        }}
      >
        <Controls>
          {MASSES.map((m) => (
            <button key={m} className="btn ghost" disabled={readOnly || !has('stand') || !has('weights')} onClick={() => setMass(state.mass === m ? 0 : m)}>
              {massLabel(m)}
            </button>
          ))}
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

const T0 = periodFor();

export const THREAD: LabModule<State> = {
  id: 'xi-1',
  grade: 'XI',
  n: 1,
  title: 'Изучение колебаний груза на нити',
  short: 'Груз на нити',
  goal: 'Выяснить, зависит ли период колебаний груза на нити от массы груза.',
  steps: [
    'Поставь штатив с нитью 1 м, грузы и секундомер.',
    'Подвесь груз 50 г и отклони его на небольшой угол.',
    'Отпусти груз. Пусти секундомер (кнопка или пробел) и останови на десяти колебаниях.',
    'Запиши время $t$ и массу. Период $T = t/10$.',
    'Повтори с грузами 100 г и 200 г и сравни периоды.',
  ],
  equipment: [
    { title: 'Штатив с нитью', note: 'длина 1 м' },
    { title: 'Набор грузов', note: '50, 100 и 200 г' },
    { title: 'Секундомер', note: 'электронный, 0,01 с' },
  ],
  initial: { placed: [], mass: 0 },
  Bench: ThreadBench,
  notebook: {
    columns: [
      { key: 'm', label: 'm', unit: 'кг', digits: 3, tol: 0.001 },
      { key: 't', label: 't', unit: 'с', digits: 2, tol: 0.01 },
    ],
    derived: [{ key: 'T', label: 'T', unit: 'с', digits: 3, formula: 'T = \\frac{t}{10}', calc: (v) => v.t / TURNS, rel: 0.02 }],
    result: {
      key: 'Tmean',
      label: '\\bar{T}',
      unit: 'с',
      digits: 3,
      formula: '\\bar{T} = \\frac{T_1 + T_2 + T_3}{3}',
      calc: (rows) => (rows.length ? rows.reduce((s, r) => s + r.T, 0) / rows.length : null),
      truth: T0,
      rel: 0.04,
    },
    minRows: 3,
    conclusion: 'период колебаний груза на нити не зависит от массы груза: при длине 1 м он около 2 с.',
  },
  // Частая ошибка: в последней строке за период приняли время десяти колебаний.
  slip: (page: Page) => {
    if (page.rows.length < 2) return page;
    const rows = page.rows.map((r) => ({ ...r, values: { ...r.values } }));
    const last = rows[rows.length - 1].values;
    last.T = last.t;
    const mean = rows.reduce((s, r) => s + r.values.T, 0) / rows.length;
    return { rows, result: Math.round(mean * 1000) / 1000 };
  },
};
