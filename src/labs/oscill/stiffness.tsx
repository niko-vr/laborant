import { useEffect, useRef, useState } from 'react';
import { useSpring } from '../../bench/useSpring';
import { buzz, clamp, useDrag } from '../../input/drag';
import { Handle } from '../../input/Handle';
import { Controls, KitTray, LabStage, toggle } from '../kit';
import type { Page } from '../notebook';
import type { BenchProps, LabModule } from '../types';
import { useLabClock } from './oscillator';
import { Bob, Coil, Retort, WatchBlock } from './parts';

/** Жёсткость пружины установки, Н/м. Ученик находит её по периоду. */
export const K = 40;
/** Для статического удлинения на рисунке — школьное g. На период оно не влияет. */
export const G = 9.8;
export const LOAD = 0.1;
export const MAX_LOADS = 3;
export const TURNS = 10;

export const periodFor = (mass: number, k = K) => 2 * Math.PI * Math.sqrt(mass / k);
export const omegaFor = (mass: number, k = K) => Math.sqrt(k / mass);
export const extensionM = (mass: number) => (mass * G) / K;
export const stiffnessFrom = (mass: number, period: number) => (period > 0 ? (4 * Math.PI * Math.PI * mass) / (period * period) : null);

const X = 200;
const TOP = 78;
const L0 = 104;
const PX = 17;
const AMAX = 0.04;
const AIM = 0.028;
const ROD = 92;
const RACK = [
  { x: 286, y: 480 },
  { x: 334, y: 480 },
  { x: 382, y: 480 },
];

type State = { placed: string[]; loads: number };

const KIT = [
  { id: 'stand', title: 'Штатив с пружиной' },
  { id: 'weights', title: 'Грузы 3×100 г' },
  { id: 'watch', title: 'Секундомер' },
];

function StiffnessBench({ state, setState, log, readOnly }: BenchProps<State>) {
  const svg = useRef<SVGSVGElement>(null);
  const mass = state.loads * LOAD;
  const clock = useLabClock(mass > 0 ? omegaFor(mass) : 1, 'spring');
  const { snap } = clock;
  const has = (id: string) => state.placed.includes(id);
  const ready = has('stand') && state.loads > 0;
  const ext = useSpring(extensionM(mass) * 100 * PX, 0, 220);
  const eqY = TOP + L0 + ext;
  const xDisp = ready && snap.pose !== 'rest' ? snap.x : 0;
  const bobY = eqY + xDisp * 100 * PX;
  const r = 14 + state.loads * 3;
  const [ghost, setGhost] = useState<{ x: number; y: number; hot: boolean } | null>(null);
  const eqRef = useRef(eqY);
  eqRef.current = eqY;

  const setLoads = (n: number) => {
    clock.rest();
    setState((s) => ({ ...s, loads: clamp(n, 0, MAX_LOADS) }));
    buzz(10);
  };

  const minX = mass > 0 ? -extensionM(mass) + 0.006 : 0;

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

  const mark = !snap.running && snap.stopped ? `${snap.t.toFixed(3)}:${snap.count}:${mass}` : '';
  useEffect(() => {
    if (!mark || !has('watch') || !ready) return;
    const trial = `m=${mass.toFixed(1)}`;
    const t = snap.t;
    const m = mass;
    const id = window.setTimeout(() => {
      log({ key: 'm', value: m, trial });
      log({ key: 't', value: t, trial });
    }, 500);
    return () => window.clearTimeout(id);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [mark]);

  const onPointer = useDrag(svg, {
    disabled: readOnly || !has('stand'),
    start: (p) => {
      if (has('weights') && state.loads < MAX_LOADS && RACK.slice(0, MAX_LOADS - state.loads).some((w) => Math.hypot(p.x - w.x, p.y - w.y) < 30)) return 'rack' as const;
      if (ready && Math.hypot(p.x - X, p.y - bobY) < r + 22) return 'bob' as const;
      return false;
    },
    move: (p, ctx) => {
      if (ctx === 'bob') {
        const meters = (p.y - eqRef.current) / (100 * PX);
        clock.setAim(clamp(meters, minX, AMAX));
      } else {
        const hot = Math.hypot(p.x - X, p.y - eqRef.current) < 50;
        setGhost({ x: p.x, y: p.y, hot });
      }
    },
    end: (p, ctx) => {
      if (ctx === 'rack') {
        if (Math.hypot(p.x - X, p.y - eqRef.current) < 56) setLoads(state.loads + 1);
        setGhost(null);
      } else clock.release();
    },
    tap: (_p, ctx) => {
      if (ctx === 'rack') setLoads(state.loads + 1);
      else if (snap.pose === 'held') clock.release();
      else if (ready) clock.hold(Math.min(AIM, AMAX));
    },
  });

  const rackLeft = MAX_LOADS - state.loads - (ghost ? 1 : 0);

  let coach: string | null = null;
  if (!has('stand')) coach = 'Поставь штатив с пружиной';
  else if (!has('weights')) coach = 'Возьми набор грузов';
  else if (!state.loads) coach = 'Подвесь груз на пружину';
  else if (!has('watch')) coach = 'Поставь секундомер';
  else if (snap.pose === 'rest' && !snap.running) coach = 'Оттяни груз вниз';
  else if (snap.pose === 'held') coach = 'Отпусти и пусти секундомер';
  else if (!snap.running) coach = 'Пусти секундомер';
  else if (snap.count < TURNS) coach = 'Считай до десяти и останови';
  else coach = 'Десять есть — останови';

  return (
    <>
      <LabStage ref={svg} viewBox="0 0 400 540" label="Пружинный маятник, грузы и секундомер" coach={coach} readOnly={readOnly}>
        <g onPointerDown={onPointer} data-pose={snap.pose}>
          <rect width={400} height={540} fill="transparent" />
          {has('stand') && (
            <>
              <Retort rodX={ROD} armY={TOP - 8} x1={ROD} x2={X} />
              <Coil x={X} y0={TOP} y1={Math.max(TOP + 28, bobY - r)} />
              <circle cx={X} cy={TOP} r={3.5} fill="#5B6470" pointerEvents="none" />
              {ready ? (
                <>
                  <Bob x={X} y={bobY} r={r} />
                  <text x={X + r + 8} y={bobY + 4} fontSize={12} fontWeight={800} fill="#23211E" pointerEvents="none">
                    {Math.round(mass * 1000)} г
                  </text>
                  <Handle
                    x={X}
                    y={bobY}
                    label="Груз на пружине"
                    value={Math.round(xDisp * 1000)}
                    min={Math.round(minX * 1000)}
                    max={Math.round(AMAX * 1000)}
                    step={5}
                    valueText={snap.pose === 'swing' ? 'качается' : 'смещение груза'}
                    disabled={readOnly}
                    onChange={(mm) => clock.hold(mm / 1000)}
                    hit={Math.max(26, r)}
                  />
                </>
              ) : (
                <path d={`M${X} ${TOP + L0} v10 a6 6 0 1 1 -8 4`} fill="none" stroke="#5B6470" strokeWidth={2.2} pointerEvents="none" />
              )}
            </>
          )}
          {has('weights') && (
            <g pointerEvents="none">
              <rect x={262} y={498} width={140} height={10} rx={3} fill="#8A6A2E" />
              {Array.from({ length: Math.max(0, rackLeft) }, (_, i) => (
                <g key={i}>
                  <Bob x={RACK[i].x} y={RACK[i].y} r={15} fill="#C5CED6" />
                  <text x={RACK[i].x} y={RACK[i].y - 22} fontSize={10} fontWeight={800} textAnchor="middle" fill="#23211E">
                    100 г
                  </text>
                </g>
              ))}
            </g>
          )}
          {ghost && <Bob x={ghost.x} y={ghost.y} r={15} label="100 г" fill={ghost.hot ? '#FFB199' : '#C5CED6'} />}
          {has('watch') && <WatchBlock x={318} y={78} t={snap.t} running={snap.running} count={snap.count} />}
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
            return { ...s, placed, loads: keep ? s.loads : 0 };
          });
        }}
      >
        <Controls>
          <button className="btn ghost" disabled={readOnly || !ready || state.loads === 0} onClick={() => setLoads(state.loads - 1)}>
            Снять груз
          </button>
          <button className="btn ghost" disabled={readOnly || !has('stand') || !has('weights') || state.loads >= MAX_LOADS} onClick={() => setLoads(state.loads + 1)}>
            Подвесить груз
          </button>
          <button className="btn ghost" disabled={readOnly || !ready || snap.running} onClick={() => clock.hold(AIM)}>
            Оттянуть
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

export const STIFFNESS: LabModule<State> = {
  id: 'xi-3',
  grade: 'XI',
  n: 3,
  title: 'Измерение жесткости пружины на основе закономерностей колебаний пружинного маятника',
  short: 'Жёсткость пружины',
  goal: 'Измерить жёсткость пружины по периоду колебаний груза на ней.',
  steps: [
    'Поставь штатив с пружиной, грузы и секундомер.',
    'Подвесь груз 100 г и оттяни его вниз от положения равновесия.',
    'Отпусти. Пусти секундомер (кнопка или пробел) и останови на десяти колебаниях.',
    'Запиши массу и время. $T = t/10$, $k = 4\\pi^2 m / T^2$.',
    'Повтори с 200 г и 300 г и найди среднюю жёсткость.',
  ],
  equipment: [
    { title: 'Штатив с пружиной' },
    { title: 'Набор грузов', note: '3 × 100 г' },
    { title: 'Секундомер', note: 'электронный, 0,01 с' },
  ],
  initial: { placed: [], loads: 0 },
  Bench: StiffnessBench,
  notebook: {
    columns: [
      { key: 'm', label: 'm', unit: 'кг', digits: 1, tol: 0.05 },
      { key: 't', label: 't', unit: 'с', digits: 2, tol: 0.01 },
    ],
    derived: [
      { key: 'T', label: 'T', unit: 'с', digits: 3, formula: 'T = \\frac{t}{10}', calc: (v) => v.t / TURNS, rel: 0.02 },
      {
        key: 'k',
        label: 'k',
        unit: 'Н/м',
        digits: 1,
        formula: 'k = \\frac{4\\pi^2 m}{T^2}',
        calc: (v) => (v.T > 0 ? (4 * Math.PI * Math.PI * v.m) / (v.T * v.T) : null),
        rel: 0.05,
      },
    ],
    result: {
      key: 'kmean',
      label: '\\bar{k}',
      unit: 'Н/м',
      digits: 1,
      formula: '\\bar{k} = \\frac{k_1 + k_2 + k_3}{3}',
      calc: (rows) => (rows.length ? rows.reduce((s, r) => s + r.k, 0) / rows.length : null),
      truth: K,
      rel: 0.08,
    },
    minRows: 3,
    conclusion: 'жёсткость пружины около 40 Н/м и не зависит от массы груза.',
  },
  // Частая ошибка: в последней строке забыли квадрат периода.
  slip: (page: Page) => {
    if (page.rows.length < 2) return page;
    const rows = page.rows.map((r) => ({ ...r, values: { ...r.values } }));
    const last = rows[rows.length - 1].values;
    last.k = Math.round(((4 * Math.PI * Math.PI * last.m) / last.T) * 10) / 10;
    const mean = rows.reduce((s, r) => s + r.values.k, 0) / rows.length;
    return { rows, result: Math.round(mean * 10) / 10 };
  },
};
