import { useEffect, useRef, useState } from 'react';
import { useSpring } from '../../bench/useSpring';
import { buzz, useDrag } from '../../input/drag';
import { Dynamometer, dynamometerHook } from '../../instruments/Dynamometer';
import { LinearTicks } from '../../instruments/scale';
import { Zoom } from '../../instruments/Zoom';
import { Controls, KitTray, LabStage, toggle } from '../kit';
import type { Page } from '../notebook';
import type { BenchProps, LabModule } from '../types';
import {
  ANGLES,
  BLOCK_MASS,
  DYNAMO,
  G,
  efficiency,
  heightOf,
  pullForce,
  totalWork,
  usefulWork,
} from './incline.physics';

const SPEC_D = { min: 0, max: DYNAMO.max, minor: DYNAMO.minor, major: 1, mid: 0.5 };
/** 300 px на 0,60 м плоскости: 5 px на сантиметр, линейка в том же масштабе. */
const PX = 5;
const BASE = { x: 30, y: 440 };
const PLANE_LEN = 300;
const BLOCK_SZ = 36;
const TRAVEL = { from: 24, to: PLANE_LEN - 165 };
const DYN = { length: 90, size: 0.9 };
const RULER_CM = 40;
const RULER_SPEC = { min: 0, max: RULER_CM, minor: 1, major: 10, mid: 5 };

type State = { placed: string[]; angle: number };

const KIT = [
  { id: 'plane', title: 'Наклонная плоскость' },
  { id: 'block', title: 'Брусок' },
  { id: 'dynamo', title: 'Динамометр' },
  { id: 'ruler', title: 'Линейка' },
];

const geometry = (angle: number) => {
  const rad = (angle * Math.PI) / 180;
  const dir = { x: Math.cos(rad), y: -Math.sin(rad) };
  const normal = { x: -Math.sin(rad), y: -Math.cos(rad) };
  const top = { x: BASE.x + PLANE_LEN * dir.x, y: BASE.y + PLANE_LEN * dir.y };
  return { rad, dir, normal, top };
};

function blockCenter(angle: number, along: number) {
  const { dir, normal } = geometry(angle);
  const s = TRAVEL.from + along * (TRAVEL.to - TRAVEL.from);
  return { x: BASE.x + s * dir.x + (normal.x * BLOCK_SZ) / 2, y: BASE.y + s * dir.y + (normal.y * BLOCK_SZ) / 2 };
}

function HeightRuler({ x }: { x: number }) {
  const len = RULER_CM * PX;
  return (
    <g pointerEvents="none">
      <rect x={x} y={BASE.y - len - 26} width={34} height={len + 30} rx={4} fill="#F3D9A4" stroke="#B88A3E" strokeWidth={1.2} />
      <LinearTicks spec={RULER_SPEC} x0={x} y0={BASE.y - len} length={len} vertical reverse />
      <text x={x + 17} y={BASE.y - len - 12} fontSize={9} fontWeight={800} textAnchor="middle" fill="#6B655C">
        см
      </text>
    </g>
  );
}

function InclineBench({ state, setState, log, readOnly }: BenchProps<State>) {
  const svg = useRef<SVGSVGElement>(null);
  const has = (id: string) => state.placed.includes(id);
  const ready = has('plane') && has('block') && has('dynamo');
  const angle = ANGLES[state.angle] ?? 30;
  const h = heightOf(angle);
  const need = pullForce(angle);
  const [zoom, setZoom] = useState<'dyn' | 'ruler' | null>(null);

  const [along, setAlong] = useState(0);
  const [uniform, setUniform] = useState(true);
  const along0 = useRef(0);
  const grab0 = useRef(0);

  const lastLog = useRef('');
  useEffect(() => {
    setAlong(0);
    lastLog.current = '';
  }, [state.angle]);

  const forceTarget = along > 0.02 ? (uniform ? need : need + 0.25) : 0;
  const forceShown = useSpring(forceTarget, 0, DYNAMO.max);
  const g = geometry(angle);
  const c = blockCenter(angle, along);
  const hook = { x: c.x + g.dir.x * (BLOCK_SZ / 2 + 4), y: c.y + g.dir.y * (BLOCK_SZ / 2 + 4) };
  const hookLocal = dynamometerHook(0, DYN.length, DYN.size);
  const dynMid = { x: hook.x + g.dir.x * hookLocal * 0.55, y: hook.y + g.dir.y * hookLocal * 0.55 };
  const rulerX = g.top.x + 14;

  useEffect(() => {
    if (!ready || along < 0.85) return;
    const trial = `${angle}°`;
    if (lastLog.current === trial) return;
    const u = uniform;
    const t = window.setTimeout(() => {
      lastLog.current = trial;
      const F = Math.round((u ? need : need + 0.25) * 100) / 100;
      log({ key: 'h', value: Math.round(h * 100) / 100, trial });
      log({ key: 'F', value: F, trial });
    }, 800);
    return () => window.clearTimeout(t);
  }, [along, ready, angle, h, need, uniform, log]);

  const proj = (p: { x: number; y: number }) => (p.x - BASE.x) * g.dir.x + (p.y - BASE.y) * g.dir.y;
  const onPull = useDrag<'block' | 'dyn' | 'ruler'>(svg, {
    disabled: readOnly,
    start: (p) => {
      if (ready && Math.hypot(p.x - dynMid.x, p.y - dynMid.y) < 70) {
        grab0.current = proj(p);
        along0.current = along;
        return 'dyn';
      }
      if (ready && Math.hypot(p.x - c.x, p.y - c.y) < 44) {
        grab0.current = proj(p);
        along0.current = along;
        return 'block';
      }
      if (has('ruler') && p.x > rulerX - 10 && p.x < rulerX + 44 && p.y > BASE.y - RULER_CM * PX - 30 && p.y < BASE.y + 4) return 'ruler';
      return false;
    },
    move: (p, what) => {
      if (what === 'ruler') return;
      const d = (proj(p) - grab0.current) / (TRAVEL.to - TRAVEL.from);
      setAlong(Math.max(0, Math.min(1, along0.current + d)));
    },
    tap: (_p, what) => setZoom(what === 'ruler' ? 'ruler' : 'dyn'),
  });

  let coach: string | null = null;
  if (!ready) coach = 'Поставь плоскость, брусок и динамометр';
  else if (!has('ruler')) coach = 'Поставь линейку — измерь высоту h';
  else if (along < 0.1) coach = 'Тяни динамометр вверх по плоскости';
  else coach = 'Коснись динамометра или линейки — увеличить';

  const arcR = 46;
  return (
    <>
      <LabStage ref={svg} viewBox="0 0 400 540" label="Наклонная плоскость и динамометр" coach={coach} readOnly={readOnly}>
        <g onPointerDown={onPull}>
          <rect x={0} y={0} width={400} height={540} fill="transparent" />
          <rect x={6} y={BASE.y} width={388} height={14} rx={3} fill="#C9A66B" />
          {has('plane') && (
            <g pointerEvents="none">
              <polygon points={`${BASE.x},${BASE.y} ${g.top.x},${g.top.y} ${g.top.x},${BASE.y}`} fill="#EBCB8B" stroke="#B88A3E" strokeWidth={2} strokeLinejoin="round" />
              <path d={`M ${BASE.x + arcR} ${BASE.y} A ${arcR} ${arcR} 0 0 0 ${BASE.x + arcR * Math.cos(g.rad)} ${BASE.y - arcR * Math.sin(g.rad)}`} fill="none" stroke="#5B6470" strokeWidth={1.4} />
              <text x={BASE.x + arcR + 8} y={BASE.y - 8} fontSize={13} fontWeight={800} fill="#3D3A35">
                α = {angle}°
              </text>
            </g>
          )}
          {has('ruler') && has('plane') && (
            <line x1={g.top.x} y1={g.top.y} x2={rulerX} y2={g.top.y} stroke="#E5484D" strokeWidth={1.4} strokeDasharray="4 3" pointerEvents="none" />
          )}
          {has('ruler') && <HeightRuler x={rulerX} />}
          {ready && (
            <g pointerEvents="none">
              <rect x={c.x - BLOCK_SZ / 2} y={c.y - BLOCK_SZ / 2} width={BLOCK_SZ} height={BLOCK_SZ} rx={4} fill="#A7AFB8" stroke="#5B6470" strokeWidth={1.4} transform={`rotate(${-angle} ${c.x} ${c.y})`} />
              <g transform={`translate(${hook.x} ${hook.y}) rotate(${90 - angle})`}>
                <Dynamometer x={0} y={-hookLocal} length={DYN.length} spec={SPEC_D} value={forceShown} size={DYN.size} />
              </g>
            </g>
          )}
        </g>
      </LabStage>
      <Zoom open={zoom === 'dyn'} title="Динамометр" viewBox="-60 -10 120 150" onClose={() => setZoom(null)}>
        <rect x={-70} y={-20} width={140} height={180} fill="#F6EEDC" />
        <Dynamometer x={0} y={0} length={DYN.length} spec={SPEC_D} value={forceShown} size={1} />
      </Zoom>
      <Zoom open={zoom === 'ruler'} title="Высота верхнего края" viewBox={`${rulerX - 40} ${g.top.y - 40} 110 80`} onClose={() => setZoom(null)}>
        <rect x={rulerX - 60} y={g.top.y - 60} width={160} height={120} fill="#F6EEDC" />
        <HeightRuler x={rulerX} />
        <line x1={rulerX - 40} y1={g.top.y} x2={rulerX + 4} y2={g.top.y} stroke="#E5484D" strokeWidth={1.4} strokeDasharray="4 3" />
      </Zoom>
      <KitTray items={KIT} placed={state.placed} readOnly={readOnly} onToggle={(id) => setState((s) => ({ ...s, placed: toggle(s.placed, id) }))}>
        <Controls>
          {ANGLES.map((a, i) => (
            <button key={a} className={`btn small${state.angle === i ? '' : ' ghost'}`} disabled={readOnly || !has('plane')} onClick={() => setState((st) => ({ ...st, angle: i }))}>
              {a}°
            </button>
          ))}
          <button
            className={`btn small${uniform ? '' : ' ghost'}`}
            disabled={readOnly || !ready}
            onClick={() => {
              setUniform(true);
              setAlong(1);
              buzz(8);
            }}
          >
            Равномерно
          </button>
          <button className={`btn small${!uniform ? '' : ' ghost'}`} disabled={readOnly || !ready} onClick={() => { setUniform(false); buzz(8); }}>
            Рывок
          </button>
        </Controls>
      </KitTray>
    </>
  );
}

export const INCLINE: LabModule<State> = {
  id: 'ix-9',
  grade: 'IX',
  n: 9,
  title: 'Изучение наклонной плоскости и измерение ее КПД',
  short: 'КПД плоскости',
  goal: 'Измерить КПД наклонной плоскости и понять, куда уходит часть работы.',
  steps: [
    'Поставь наклонную плоскость, брусок, динамометр и линейку.',
    'Выбери угол и измерь высоту h.',
    'Тяни брусок вверх равномерно, запиши F.',
    'Найди $A_п = mgh$, $A_з = Fl$ и $η = A_п/A_з · 100\\%$.',
  ],
  equipment: [
    { title: 'Наклонная плоскость', note: 'длина 0,60 м' },
    { title: 'Брусок', note: '0,2 кг' },
    { title: 'Динамометр', note: '0…5 Н, 0,1 Н' },
    { title: 'Линейка', note: '0…60 см' },
  ],
  initial: { placed: [], angle: 2 },
  Bench: InclineBench,
  notebook: {
    trial: { label: 'угол' },
    columns: [
      { key: 'h', label: 'h', unit: 'м', digits: 2, tol: 0.02 },
      { key: 'F', label: 'F', unit: 'Н', digits: 2, tol: 0.05 },
    ],
    derived: [
      { key: 'Ap', label: 'A_п', unit: 'Дж', digits: 2, formula: 'A_п = mgh', calc: (v) => (v.h > 0 ? BLOCK_MASS * G * v.h : null), rel: 0.04 },
      { key: 'Az', label: 'A_з', unit: 'Дж', digits: 2, formula: 'A_з = Fl', calc: (v) => (v.F > 0 ? totalWork(v.F) : null), rel: 0.05 },
      {
        key: 'eta',
        label: 'η',
        unit: '%',
        digits: 1,
        formula: 'η = A_п/A_з · 100\\%',
        calc: (v) => {
          const ap = BLOCK_MASS * G * v.h;
          const az = totalWork(v.F);
          return az > 0 ? (ap / az) * 100 : null;
        },
        rel: 0.06,
      },
    ],
    result: {
      key: 'eta30',
      label: 'η_{30°}',
      unit: '%',
      digits: 1,
      formula: 'КПД при 30°',
      calc: (rows) => rows.find((r) => Math.abs(r.eta - 81) < 15)?.eta ?? rows[0]?.eta ?? null,
      truth: efficiency(30, pullForce(30)) ?? 81.6,
      rel: 0.08,
    },
    minRows: 2,
    conclusion: 'КПД меньше 100 %: часть работы уходит на преодоление трения.',
  },
  slip: (page: Page) => {
    const rows = page.rows.map((r) => ({ ...r, values: { ...r.values } }));
    if (!rows.length) return page;
    const last = rows[rows.length - 1].values;
    last.F = Math.round((last.F + 0.3) * 100) / 100;
    last.Az = Math.round(totalWork(last.F) * 100) / 100;
    last.eta = Math.round(((last.Ap ?? BLOCK_MASS * G * last.h) / last.Az) * 1000) / 10;
    return { rows, result: last.eta };
  },
};

export { pullForce, efficiency, heightOf, usefulWork };