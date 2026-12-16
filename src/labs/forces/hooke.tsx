import { useEffect, useRef, useState } from 'react';
import { useSpring } from '../../bench/useSpring';
import { buzz, snap, useDrag, type Pt } from '../../input/drag';
import { Ruler } from '../../instruments/Ruler';
import { Zoom } from '../../instruments/Zoom';
import { Controls, KitTray, LabStage, toggle } from '../kit';
import type { Page } from '../notebook';
import type { BenchProps, LabModule } from '../types';

/** g, принятое в школьном курсе. */
export const G = 9.8;
/** Жёсткость пружины, Н/м. */
export const K = 40;
/** Указатель без груза стоит не на нуле линейки, см. */
export const X0 = 1.2;
export const LOAD = 0.1;
export const MAX_LOADS = 3;

export const extensionCm = (m: number) => ((m * G) / K) * 100;

// Геометрия стола (координаты viewBox 400×540).
const PX = 20; // пикселей на сантиметр
const TOP = 80; // верх пружины
const L0 = 120; // длина пружины без груза
const RX = 262; // левый край линейки
const POINTER0 = TOP + L0;
const RULER_TOP = POINTER0 - X0 * PX;
const HOOK_X = 220;
const RACK = [
  { x: 330, y: 470 },
  { x: 330, y: 440 },
  { x: 330, y: 410 },
];
const SPEC = { min: 0, max: 15, minor: 0.1, major: 1, mid: 0.5 };

type State = { placed: string[]; loads: number };

const KIT = [
  { id: 'stand', title: 'Штатив' },
  { id: 'spring', title: 'Пружина' },
  { id: 'ruler', title: 'Линейка' },
  { id: 'weights', title: 'Грузы 3 × 100 г' },
];

function Coil({ x, y0, y1 }: { x: number; y0: number; y1: number }) {
  const n = 14;
  const h = (y1 - y0 - 16) / n;
  let d = `M${x} ${y0} v8`;
  for (let i = 0; i < n; i += 1) d += ` l${i % 2 ? -14 : 14} ${h / 2} l${i % 2 ? 14 : -14} ${h / 2}`;
  d += ' v8';
  return <path d={d} fill="none" stroke="#5B6470" strokeWidth={2.2} strokeLinejoin="round" />;
}

function Weight({ x, y, ghost, hot }: { x: number; y: number; ghost?: boolean; hot?: boolean }) {
  return (
    <g opacity={ghost ? 0.9 : 1} pointerEvents="none">
      <rect x={x - 20} y={y - 9} width={40} height={18} rx={4} fill={hot ? '#FFB199' : '#A7AFB8'} stroke="#5B6470" strokeWidth={1.4} />
      <text x={x} y={y + 4.5} fontSize={10} fontWeight={800} textAnchor="middle" fill="#2B2E33">
        100 г
      </text>
    </g>
  );
}

function HookeBench({ state, setState, log, readOnly }: BenchProps<State>) {
  const svg = useRef<SVGSVGElement>(null);
  const has = (id: string) => state.placed.includes(id);
  const ready = has('stand') && has('spring');
  const mass = state.loads * LOAD;
  const ext = useSpring(extensionCm(mass) * PX, -40, 400);
  const pointerY = POINTER0 + ext;
  const hookY = pointerY + 22;
  const [drag, setDrag] = useState<(Pt & { from: 'rack' | 'hook'; hot: boolean }) | null>(null);
  const [zoom, setZoom] = useState(false);

  useEffect(() => {
    if (!ready || !has('ruler')) return;
    const t = window.setTimeout(() => {
      if (state.loads === 0) return;
      log({ key: 'x', value: extensionCm(mass), trial: `m=${mass.toFixed(1)}` });
      log({ key: 'F', value: mass * G, trial: `m=${mass.toFixed(1)}` });
    }, 900);
    return () => window.clearTimeout(t);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [state.loads, ready, state.placed.length]);

  const setLoads = (n: number) => {
    setState((s) => ({ ...s, loads: Math.max(0, Math.min(MAX_LOADS, n)) }));
    buzz(10);
  };

  const hookTarget = { x: HOOK_X, y: hookY + 10 + state.loads * 18 };
  const onRack = useDrag<'rack' | 'hook'>(svg, {
    disabled: readOnly || !ready,
    start: (p) => {
      const fromRack = state.loads < MAX_LOADS && has('weights') && Math.abs(p.x - RACK[0].x) < 36 && p.y > 392 && p.y < 500;
      const fromHook = state.loads > 0 && Math.abs(p.x - HOOK_X) < 34 && p.y > hookY && p.y < hookY + 30 + state.loads * 18;
      if (fromHook) return 'hook';
      if (fromRack) return 'rack';
      return false;
    },
    move: (p, from) => setDrag({ ...p, from, hot: !!snap(p, [hookTarget], 46, drag?.hot ? hookTarget : null) }),
    end: (p, from) => {
      const onHook = !!snap(p, [hookTarget], 46, drag?.hot ? hookTarget : null);
      if (from === 'rack' && onHook) setLoads(state.loads + 1);
      if (from === 'hook' && !onHook) setLoads(state.loads - 1);
      setDrag(null);
    },
    tap: (_, from) => setLoads(state.loads + (from === 'rack' ? 1 : -1)),
  });

  const rackLeft = MAX_LOADS - state.loads - (drag?.from === 'rack' ? 1 : 0);
  const hanging = state.loads - (drag?.from === 'hook' ? 1 : 0);

  let coach: string | null = null;
  if (!ready) coach = 'Поставь штатив и пружину из комплекта';
  else if (!has('ruler')) coach = 'Поставь линейку к указателю';
  else if (!has('weights')) coach = 'Возьми набор грузов';
  else if (state.loads === 0 && !drag) coach = 'Перетащи груз на крючок пружины';
  else if (state.loads > 0 && !drag && state.loads < 2) coach = 'Коснись линейки — рассмотреть отсчёт';

  const pointer = (
    <g pointerEvents="none">
      <line x1={HOOK_X} x2={RX + 2} y1={pointerY} y2={pointerY} stroke="#E5484D" strokeWidth={1.6} />
      <path d={`M${RX + 2} ${pointerY} l-8 -4 v8 z`} fill="#E5484D" />
    </g>
  );

  return (
    <>
      <LabStage ref={svg} viewBox="0 0 400 540" label="Штатив с пружиной, линейка и грузы" coach={coach} readOnly={readOnly}>
        <g onPointerDown={onRack}>
          <rect x={0} y={0} width={400} height={540} fill="transparent" />
          {has('stand') && (
            <g pointerEvents="none">
              <rect x={60} y={500} width={150} height={16} rx={5} fill="#4A4F57" />
              <rect x={104} y={60} width={10} height={442} rx={3} fill="#7D8590" />
              <rect x={100} y={68} width={150} height={10} rx={3} fill="#7D8590" />
              <rect x={96} y={62} width={26} height={22} rx={4} fill="#4A4F57" />
            </g>
          )}
          {ready && (
            <g pointerEvents="none">
              <Coil x={HOOK_X} y0={TOP} y1={pointerY} />
              <circle cx={HOOK_X} cy={pointerY} r={3.5} fill="#5B6470" />
              <path d={`M${HOOK_X} ${pointerY} v14 a6 6 0 1 1 -6 6`} fill="none" stroke="#5B6470" strokeWidth={2.4} />
            </g>
          )}
          {ready && Array.from({ length: hanging }, (_, i) => <Weight key={i} x={HOOK_X} y={hookY + 10 + i * 18} />)}
          {has('ruler') && (
            <g onClick={() => !readOnly && setZoom(true)} style={{ cursor: 'zoom-in' }}>
              <rect x={RX - 6} y={RULER_TOP - 14} width={50} height={15 * PX + 28} fill="transparent" />
              <Ruler x={RX} y={RULER_TOP} length={15 * PX} spec={SPEC} vertical />
            </g>
          )}
          {ready && pointer}
          {has('weights') && (
            <g pointerEvents="none">
              <rect x={296} y={486} width={68} height={10} rx={3} fill="#8A6A2E" />
              {Array.from({ length: Math.max(0, rackLeft) }, (_, i) => (
                <Weight key={i} x={RACK[i].x} y={RACK[i].y} />
              ))}
            </g>
          )}
          {ready && drag?.hot && <circle cx={hookTarget.x} cy={hookTarget.y} r={26} fill="none" stroke="#FF5B3A" strokeWidth={2.5} strokeDasharray="4 5" pointerEvents="none" />}
          {drag && <Weight x={drag.x} y={drag.y} ghost hot={drag.hot} />}
        </g>
      </LabStage>
      <KitTray items={KIT} placed={state.placed} readOnly={readOnly} onToggle={(id) => setState((s) => ({ ...s, placed: toggle(s.placed, id), loads: id === 'spring' || id === 'stand' || id === 'weights' ? 0 : s.loads }))}>
        <Controls>
          <button className="btn small ghost" disabled={readOnly || !ready || !has('weights') || state.loads === 0} onClick={() => setLoads(state.loads - 1)}>
            Снять груз
          </button>
          <button className="btn small" disabled={readOnly || !ready || !has('weights') || state.loads === MAX_LOADS} onClick={() => setLoads(state.loads + 1)}>
            Подвесить груз
          </button>
        </Controls>
      </KitTray>
      <Zoom open={zoom} title="Линейка у указателя" viewBox={`${RX - 50} ${pointerY - 36} 130 72`} onClose={() => setZoom(false)}>
        <rect x={RX - 60} y={pointerY - 50} width={160} height={100} fill="#F6EEDC" />
        <Ruler x={RX} y={RULER_TOP} length={15 * PX} spec={SPEC} vertical />
        {pointer}
      </Zoom>
    </>
  );
}

export const HOOKE: LabModule<State> = {
  id: 'ix-4',
  grade: 'IX',
  n: 4,
  title: 'Проверка закона Гука',
  short: 'Закон Гука',
  goal: 'Проверить, что сила упругости пружины пропорциональна её удлинению, и найти жёсткость пружины.',
  steps: [
    'Поставь штатив, пружину, линейку и грузы.',
    'Запиши, где стоит указатель без груза — это начало отсчёта.',
    'Подвесь груз 100 г и сними новое положение указателя по линейке.',
    'Удлинение $x$ — разность двух отсчётов. Сила $F = mg$.',
    'Повтори с 200 и 300 г, посчитай $k = \\frac{F}{x}$ и среднее.',
  ],
  equipment: [
    { title: 'Штатив с муфтой' },
    { title: 'Пружина с указателем' },
    { title: 'Линейка', note: '0–15 см, цена деления 1 мм' },
    { title: 'Набор грузов', note: '3 × 100 г' },
  ],
  initial: { placed: [], loads: 0 },
  Bench: HookeBench,
  notebook: {
    columns: [
      { key: 'F', label: 'F', unit: 'Н', digits: 2, tol: 0.02 },
      { key: 'x', label: 'x', unit: 'см', digits: 1, tol: 0.1 },
    ],
    derived: [{ key: 'k', label: 'k', unit: 'Н/м', digits: 0, formula: 'k = \\frac{F}{x}', calc: (v) => (v.x > 0 ? v.F / (v.x / 100) : null), rel: 0.04 }],
    result: { key: 'kmean', label: '\\bar{k}', unit: 'Н/м', digits: 0, formula: '\\bar{k} = \\frac{k_1 + k_2 + k_3}{3}', calc: (rows) => (rows.length ? rows.reduce((s, r) => s + (r.k ?? 0), 0) / rows.length : null), truth: K, rel: 0.08 },
    minRows: 3,
    conclusion: 'удлинение растёт пропорционально силе, закон Гука выполняется, жёсткость около 40 Н/м.',
  },
  // Частая ошибка: в последней строке записано положение указателя вместо удлинения.
  slip: (page: Page) => {
    if (page.rows.length < 2) return page;
    const rows = page.rows.map((r) => ({ ...r, values: { ...r.values } }));
    const last = rows[rows.length - 1].values;
    last.x = Math.round((last.x + X0) * 10) / 10;
    last.k = Math.round(last.F / (last.x / 100));
    const result = Math.round(rows.reduce((s, r) => s + r.values.k, 0) / rows.length);
    return { rows, result };
  },
};
