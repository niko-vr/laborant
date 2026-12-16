import { useEffect, useRef, useState } from 'react';
import { useSpring } from '../../bench/useSpring';
import { buzz, useDrag } from '../../input/drag';
import { along, LinearTicks } from '../../instruments/scale';
import { Ruler } from '../../instruments/Ruler';
import { Zoom } from '../../instruments/Zoom';
import { Controls, KitTray, LabStage, toggle } from '../kit';
import type { Page } from '../notebook';
import type { BenchProps, LabModule } from '../types';
import { LoggedMark, Wood } from './marks';

/** Коэффициент поверхностного натяжения раствора, Н/м. */
export const SIGMA = 0.04;
export const G = 9.8;
/** Наружный диаметр носика, мм. */
export const TIP_MM = 8;
export const DROP_N = 20;

/** Масса DROP_N капель, г: mg = π d σ на каждую. */
export const MASS_G = (SIGMA * Math.PI * (TIP_MM / 1000) * DROP_N * 1000) / G;

export function sigmaFromDrops(mGram: number, dMm: number, n: number): number | null {
  if (!(mGram > 0) || !(dMm > 0) || !(n > 0)) return null;
  return ((mGram / 1000) * G) / (Math.PI * (dMm / 1000) * n);
}

/** Рамка: F = 2σl. Оставлено из школьной модели отрыва плёнки. */
export const SURFACE = {
  sigma: SIGMA,
  lMin: 0.04,
  lMax: 0.1,
  lStep: 0.01,
  tol: 0.00015,
  sigmaTol: 0.002,
};

export function forceFor(l: number): number {
  return 2 * SURFACE.sigma * l;
}

export function sigmaFrom(force: number, l: number): number | null {
  if (l <= 0) return null;
  return force / (2 * l);
}

export function mN(force: number): string {
  return (force * 1000).toFixed(1).replace('.', ',');
}

export function sigmaText(value: number, digits = 3): string {
  return value.toFixed(digits).replace('.', ',');
}

export function cmText(l: number): string {
  return String(Math.round(l * 100));
}

export function checkForce(typedMN: number, l: number): { ok: boolean; error?: string } {
  if (!Number.isFinite(typedMN)) return { ok: false, error: 'Запиши показание динамометра числом, мН.' };
  if (Math.abs(typedMN / 1000 - forceFor(l)) > SURFACE.tol) {
    return { ok: false, error: 'Стрелка динамометра стоит на другом делении: посмотри на шкалу.' };
  }
  return { ok: true };
}

export function filmBroken(pull: number): boolean {
  return pull >= 1;
}

export function sigmasAgree(values: number[]): boolean {
  if (values.length < 2) return false;
  return values.every((value) => Math.abs(value - SURFACE.sigma) <= SURFACE.sigmaTol);
}

const RULER_SPEC = { min: 0, max: 20, minor: 1, major: 5 };
const MASS_SPEC = { min: 0, max: 5, minor: 0.1, major: 1, mid: 0.5 };
const PX = 8;
const RULER_X = 48;
const TIP_LEFT = RULER_X + 6 * PX;
const TIP_RIGHT = RULER_X + 14 * PX;
const TIP_CX = (TIP_LEFT + TIP_RIGHT) / 2;
const DROP_Y0 = 268;
const CUP_Y = 400;

type Phase = 'idle' | 'run' | 'done';
type State = { placed: string[]; phase: Phase };

const KIT = [
  { id: 'burette', title: 'Бюретка' },
  { id: 'scale', title: 'Весы' },
  { id: 'ruler', title: 'Линейка' },
];

function SurfaceBench({ state, setState, log, readings, readOnly }: BenchProps<State>) {
  const svg = useRef<SVGSVGElement>(null);
  const has = (id: string) => state.placed.includes(id);
  const [fly, setFly] = useState<number[]>([]);
  const [landed, setLanded] = useState(0);
  const [zoom, setZoom] = useState<'tip' | 'mass' | null>(null);
  const ready = has('burette') && has('scale') && has('ruler');
  const massTarget = state.phase === 'idle' ? 0 : (landed / DROP_N) * MASS_G;
  const massShown = useSpring(massTarget, 0, 5);
  const running = state.phase === 'run';

  useEffect(() => {
    if (!running) return;
    setLanded(0);
    setFly([]);
    let raf = 0;
    let last = performance.now();
    let acc = 0;
    let spawned = 0;
    const drops: { y: number; v: number }[] = [];
    const loop = (now: number) => {
      const dt = Math.min(0.032, (now - last) / 1000);
      last = now;
      acc += dt;
      if (spawned < DROP_N && acc >= 0.48) {
        acc = 0;
        spawned += 1;
        drops.push({ y: DROP_Y0, v: 30 });
      }
      let nLand = 0;
      const ys: number[] = [];
      for (const d of drops) {
        d.v += 2200 * dt;
        d.y += d.v * dt;
        if (d.y >= CUP_Y) nLand += 1;
        else ys.push(d.y);
      }
      setFly(ys);
      setLanded(nLand);
      if (spawned < DROP_N || ys.length) raf = requestAnimationFrame(loop);
      else setState((s) => (s.phase === 'run' ? { ...s, phase: 'done' } : s));
    };
    raf = requestAnimationFrame(loop);
    return () => cancelAnimationFrame(raf);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [running]);

  useEffect(() => {
    if (!ready || state.phase !== 'done') return;
    const id = window.setTimeout(() => {
      log({ key: 'n', value: DROP_N });
      log({ key: 'm', value: MASS_G });
      log({ key: 'd', value: TIP_MM });
    }, 600);
    return () => window.clearTimeout(id);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [state.phase, ready]);

  useEffect(() => {
    if (!ready || !has('ruler')) return;
    const id = window.setTimeout(() => log({ key: 'd', value: TIP_MM }), 500);
    return () => window.clearTimeout(id);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [state.placed.length, ready]);

  const open = () => {
    if (readOnly || !ready || state.phase === 'run') return;
    setState((s) => ({ ...s, phase: 'run' }));
    buzz(10);
  };

  const onTap = useDrag(svg, {
    disabled: readOnly || !ready || state.phase === 'run',
    tap: (p) => {
      if (Math.hypot(p.x - TIP_CX - 22, p.y - 160) < 36) open();
    },
  });

  const level = 18 + (landed / DROP_N) * 36;
  const pointer = along(MASS_SPEC, Math.max(0, Math.min(5, massShown)), 160);

  let coach: string | null = null;
  if (!ready) coach = 'Поставь бюретку, весы и линейку';
  else if (state.phase === 'idle') coach = 'Открой кран и считай капли';
  else if (state.phase === 'run') coach = 'Считай падающие капли';
  else coach = 'Сними массу и диаметр носика';

  return (
    <>
      <LabStage ref={svg} viewBox="0 0 400 540" label="Бюретка, стакан на весах и линейка у носика" coach={coach} readOnly={readOnly}>
        <Wood />
        <LoggedMark readings={readings} />
        {has('burette') && (
          <g pointerEvents="none">
            <rect x={TIP_CX - 9} y={36} width={18} height={148} rx={4} fill="#F7FBFD" stroke="#7D8590" strokeWidth={2} />
            <rect x={TIP_CX - 5} y={48} width={10} height={Math.max(8, 100 - level)} fill="#C5E4F5" />
            <rect x={TIP_LEFT} y={188} width={TIP_RIGHT - TIP_LEFT} height={12} rx={2} fill="#7D8590" />
            <line x1={TIP_LEFT} y1={200} x2={TIP_LEFT} y2={218} stroke="#23211E" strokeWidth={1.2} />
            <line x1={TIP_RIGHT} y1={200} x2={TIP_RIGHT} y2={218} stroke="#23211E" strokeWidth={1.2} />
            <rect x={TIP_CX - 3} y={200} width={6} height={18} fill="#9AA3AD" />
            <circle cx={TIP_CX + 22} cy={160} r={9} fill={state.phase === 'idle' ? '#E5484D' : '#3E9B6A'} stroke="#23211E" strokeWidth={1.2} />
          </g>
        )}
        {has('ruler') && (
          <g onClick={() => setZoom('tip')} style={{ cursor: 'zoom-in' }}>
            <rect x={RULER_X - 16} y={198} width={200} height={52} fill="transparent" />
            <Ruler x={RULER_X} y={206} length={20 * PX} spec={RULER_SPEC} unit="мм" size={0.7} />
          </g>
        )}
        {has('burette') && (
          <g onPointerDown={onTap}>
            <circle cx={TIP_CX + 22} cy={160} r={22} fill="transparent" />
          </g>
        )}
        {fly.map((y, i) => (
          <ellipse key={i} cx={TIP_CX} cy={y} rx={7} ry={9} fill="#9ED4EE" stroke="#5B8EAA" strokeWidth={1} />
        ))}
        {has('scale') && (
          <g pointerEvents="none">
            <rect x={TIP_CX - 46} y={392} width={92} height={70} rx={6} fill="#F7FBFD" stroke="#7D8590" strokeWidth={2} />
            <path d={`M${TIP_CX - 36} ${430 - level} H${TIP_CX + 36} V452 H${TIP_CX - 36} Z`} fill="#D5EEF8" />
            <rect x={TIP_CX - 70} y={468} width={140} height={10} rx={3} fill="#5B6470" />
            <line x1={TIP_CX + 70} x2={230} y1={472} y2={430} stroke="#7D8590" strokeWidth={2} />
          </g>
        )}
        {has('scale') && (
          <g onClick={() => setZoom('mass')} style={{ cursor: 'zoom-in' }}>
            <rect x={220} y={400} width={176} height={70} rx={8} fill="#F4F7F8" stroke="#5B6470" />
            <LinearTicks spec={MASS_SPEC} x0={228} y0={412} length={160} size={0.55} />
            <path d={`M${228 + pointer} 446 l-5 10 h10 z`} fill="#E5484D" />
            <text x={384} y={462} fontSize={10} fontWeight={800} fill="#5B6470">
              г
            </text>
          </g>
        )}
      </LabStage>
      <KitTray
        items={KIT}
        placed={state.placed}
        readOnly={readOnly}
        onToggle={(id) => setState((s) => ({ ...s, placed: toggle(s.placed, id), phase: 'idle' }))}
      >
        <Controls>
          <button className="btn small" disabled={readOnly || !ready || state.phase === 'run'} onClick={open}>
            {state.phase === 'done' ? 'Повторить' : 'Открыть кран'}
          </button>
        </Controls>
      </KitTray>
      <Zoom open={zoom === 'tip'} title="Носик бюретки" viewBox={`${TIP_LEFT - 40} 168 210 108`} onClose={() => setZoom(null)}>
        <rect x={TIP_LEFT - 50} y={160} width={220} height={130} fill="#F6EEDC" />
        <Ruler x={RULER_X} y={206} length={20 * PX} spec={RULER_SPEC} unit="мм" size={0.85} />
        <rect x={TIP_LEFT} y={188} width={TIP_RIGHT - TIP_LEFT} height={12} rx={2} fill="#7D8590" />
        <line x1={TIP_LEFT} y1={200} x2={TIP_LEFT} y2={218} stroke="#23211E" strokeWidth={1.4} />
        <line x1={TIP_RIGHT} y1={200} x2={TIP_RIGHT} y2={218} stroke="#23211E" strokeWidth={1.4} />
      </Zoom>
      <Zoom open={zoom === 'mass'} title="Весы" viewBox={`${200 + pointer - 40} 390 120 90`} onClose={() => setZoom(null)}>
        <rect x={180} y={380} width={220} height={110} fill="#F6EEDC" />
        <rect x={220} y={400} width={176} height={70} rx={8} fill="#F4F7F8" stroke="#5B6470" />
        <LinearTicks spec={{ min: 0, max: 5, minor: 0.05, major: 0.5, mid: 0.1 }} x0={228} y0={412} length={160} size={0.7} />
        <path d={`M${228 + pointer} 446 l-5 10 h10 z`} fill="#E5484D" />
      </Zoom>
    </>
  );
}

const sigmaOf = (v: Record<string, number>) => sigmaFromDrops(v.m, v.d, v.n);

export const X_3A: LabModule<State> = {
  id: 'x-3a',
  grade: 'X',
  n: 3,
  level: 'advanced',
  title: 'Измерение поверхностного натяжения.',
  short: 'Натяжение',
  goal: 'Измерить коэффициент поверхностного натяжения раствора по массе капель, оторвавшихся от носика бюретки.',
  steps: [
    'Поставь бюретку, весы и линейку к носику.',
    'По линейке измерь наружный диаметр носика $d$.',
    'Открой кран и сосчитай капли: они падают в стакан на весах.',
    'Когда капли кончатся, сними массу $m$.',
    'Посчитай $\\sigma = \\frac{mg}{\\pi d n}$. У капли одна линия отрыва по окружности носика.',
  ],
  equipment: [
    { title: 'Бюретка с раствором', note: 'капля отрывается, когда вес равен πdσ' },
    { title: 'Весы', note: '0…5 г' },
    { title: 'Линейка', note: 'у носика, миллиметры' },
  ],
  initial: { placed: [], phase: 'idle' },
  Bench: SurfaceBench,
  notebook: {
    columns: [
      { key: 'n', label: 'n', unit: '', digits: 0, tol: 0.5 },
      { key: 'm', label: 'm', unit: 'г', digits: 2, tol: 0.01 },
      { key: 'd', label: 'd', unit: 'мм', digits: 0, tol: 0.5 },
    ],
    derived: [
      {
        key: 'sigma',
        label: '\\sigma',
        unit: 'Н/м',
        digits: 3,
        formula: '\\sigma = \\frac{mg}{\\pi d n}',
        calc: sigmaOf,
        rel: 0.03,
      },
    ],
    result: {
      key: 'sigma',
      label: '\\sigma',
      unit: 'Н/м',
      digits: 3,
      formula: '\\sigma = \\frac{mg}{\\pi d n}',
      calc: (rows) => (rows.length ? sigmaOf(rows[rows.length - 1]) : null),
      truth: SIGMA,
      rel: 0.05,
    },
    minRows: 1,
    conclusion: 'коэффициент поверхностного натяжения раствора около 0,040 Н/м.',
  },
  slip: (page: Page) => {
    if (!page.rows.length) return page;
    const rows = page.rows.map((r) => ({ ...r, values: { ...r.values } }));
    const v = rows[0].values;
    v.n = v.n - 2;
    const s = sigmaOf(v);
    if (s !== null) v.sigma = Math.round(s * 1000) / 1000;
    return { rows, result: v.sigma };
  },
};
