import { useEffect, useRef, useState } from 'react';
import { useSpring } from '../../bench/useSpring';
import { buzz, snap, useDrag, type Pt } from '../../input/drag';
import { Ruler } from '../../instruments/Ruler';
import { Controls, KitTray, LabStage, toggle } from '../kit';
import type { Page } from '../notebook';
import type { BenchProps, LabModule } from '../types';
import {
  ARM_MAX,
  ARM_MIN,
  ARM_STEP,
  LEVER_WEIGHTS,
  balanced,
  leverTilt,
  moment,
  snapArm,
} from './lever.physics';

const PIVOT = { x: 200, y: 188 };
const PX = 5;
const BEAM = 175;
const RULER_Y = 420;
const SPEC = { min: 0, max: ARM_MAX, minor: 1, major: 5, mid: 0 };

type Hang = { force: number; arm: number };
type State = { placed: string[]; left: Hang | null; right: Hang | null };

const KIT = [
  { id: 'lever', title: 'Рычаг' },
  { id: 'weights', title: 'Набор грузов' },
  { id: 'ruler', title: 'Линейка' },
];

const RACK = [
  { x: 318, y: 468, f: 1 },
  { x: 352, y: 468, f: 2 },
  { x: 386, y: 468, f: 3 },
];

function WeightTag({ x, y, f, ghost, hot }: { x: number; y: number; f: number; ghost?: boolean; hot?: boolean }) {
  return (
    <g opacity={ghost ? 0.92 : 1} pointerEvents="none">
      <rect x={x - 18} y={y - 11} width={36} height={22} rx={5} fill={hot ? '#FFB199' : '#A7AFB8'} stroke="#5B6470" strokeWidth={1.4} />
      <text x={x} y={y + 4} fontSize={10} fontWeight={800} textAnchor="middle" fill="#2B2E33">
        {f} Н
      </text>
    </g>
  );
}

function hookPt(side: 'left' | 'right', arm: number, angle: number) {
  const d = arm * PX;
  const c = Math.cos(angle);
  const s = Math.sin(angle);
  return side === 'left'
    ? { x: PIVOT.x - d * c, y: PIVOT.y + d * s }
    : { x: PIVOT.x + d * c, y: PIVOT.y - d * s };
}

function LeverBench({ state, setState, log, readOnly }: BenchProps<State>) {
  const svg = useRef<SVGSVGElement>(null);
  const has = (id: string) => state.placed.includes(id);
  const ready = has('lever') && has('weights');
  const setup = {
    leftForce: state.left?.force ?? 0,
    leftArm: state.left?.arm ?? 0,
    rightForce: state.right?.force ?? 0,
    rightArm: state.right?.arm ?? 0,
  };
  const tiltRaw = ready && state.left && state.right ? leverTilt(setup) : 0;
  const angle = useSpring(Math.max(-0.18, Math.min(0.18, tiltRaw * 0.55)), -0.2, 0.2);
  const isBalanced = ready && state.left && state.right && balanced(setup);

  type DragCtx = { from: 'rack' | 'left' | 'right'; f: number };
  const [drag, setDrag] = useState<(Pt & DragCtx & { snap: { x: number; y: number; arm: number } | null }) | null>(null);
  const snapRef = useRef<{ x: number; y: number; arm: number } | null>(null);

  const usedForces = () => new Set([state.left?.force, state.right?.force].filter(Boolean));

  const targets = (side: 'left' | 'right') => {
    const out: { x: number; y: number; arm: number }[] = [];
    for (let arm = ARM_MIN; arm <= ARM_MAX; arm += ARM_STEP) {
      const p = hookPt(side, arm, angle);
      out.push({ ...p, arm });
    }
    return out;
  };

  const hang = (side: 'left' | 'right', force: number, arm: number) => {
    const other = side === 'left' ? state.right : state.left;
    if (other?.force === force) return;
    setState((s) => ({
      ...s,
      [side]: { force, arm: snapArm(arm) },
    }));
    buzz(10);
  };

  const clearSide = (side: 'left' | 'right') => setState((s) => ({ ...s, [side]: null }));

  const onBoard = useDrag<DragCtx>(svg, {
    disabled: readOnly || !ready,
    start: (p) => {
      for (const r of RACK) {
        if (usedForces().has(r.f)) continue;
        if (Math.hypot(p.x - r.x, p.y - r.y) < 28) return { from: 'rack', f: r.f };
      }
      if (state.left) {
        const hp = hookPt('left', state.left.arm, angle);
        if (Math.hypot(p.x - hp.x, p.y - hp.y) < 30) return { from: 'left', f: state.left.force };
      }
      if (state.right) {
        const hp = hookPt('right', state.right.arm, angle);
        if (Math.hypot(p.x - hp.x, p.y - hp.y) < 30) return { from: 'right', f: state.right.force };
      }
      return false;
    },
    move: (p, ctx) => {
      const side = ctx.from === 'rack' ? (p.x < PIVOT.x ? 'left' : 'right') : ctx.from;
      const tgs = targets(side);
      const hit = snap(p, tgs, 34, snapRef.current);
      snapRef.current = hit;
      setDrag({ ...p, ...ctx, snap: hit });
    },
    end: (p, ctx) => {
      const side = ctx.from === 'rack' ? (p.x < PIVOT.x ? 'left' : 'right') : ctx.from;
      const tgs = targets(side);
      const hit = snap(p, tgs, 34, snapRef.current);
      const arm = hit?.arm ?? snapArm(Math.abs(p.x - PIVOT.x) / PX);
      if (ctx.from === 'rack' && Math.abs(p.x - PIVOT.x) > ARM_MIN * PX) hang(side, ctx.f, arm);
      if (ctx.from === 'left' || ctx.from === 'right') {
        if (p.y > 430 && Math.abs(p.x - 330) < 90) clearSide(ctx.from);
        else hang(ctx.from, ctx.f, arm);
      }
      snapRef.current = null;
      setDrag(null);
    },
    tap: (_, ctx) => {
      if (ctx.from === 'left' || ctx.from === 'right') clearSide(ctx.from);
    },
  });

  const lastLog = useRef('');
  useEffect(() => {
    if (!isBalanced || !state.left || !state.right) return;
    const trial = `${state.left.force}·${state.left.arm}/${state.right.force}·${state.right.arm}`;
    if (lastLog.current === trial) return;
    const t = window.setTimeout(() => {
      lastLog.current = trial;
      log({ key: 'F1', value: state.left!.force, trial });
      log({ key: 'l1', value: state.left!.arm, trial });
      log({ key: 'F2', value: state.right!.force, trial });
      log({ key: 'l2', value: state.right!.arm, trial });
    }, 800);
    return () => window.clearTimeout(t);
  }, [isBalanced, state.left, state.right, log]);

  let coach: string | null = null;
  if (!ready) coach = 'Поставь рычаг и грузы';
  else if (!has('ruler')) coach = 'Поставь линейку под рычагом';
  else if (!state.left || !state.right) coach = 'Перетащи груз с полки на крючок рычага';
  else if (!isBalanced) coach = 'Сдвинь груз по плечу — рычаг должен стать горизонтальным';
  else coach = 'Запиши силы и плечи, посчитай моменты';

  const beamL = { x: PIVOT.x - BEAM * Math.cos(angle), y: PIVOT.y + BEAM * Math.sin(angle) };
  const beamR = { x: PIVOT.x + BEAM * Math.cos(angle), y: PIVOT.y - BEAM * Math.sin(angle) };

  return (
    <>
      <LabStage ref={svg} viewBox="0 0 400 540" label="Рычаг на штативе" coach={coach} readOnly={readOnly}>
        <g onPointerDown={onBoard}>
          <rect x={0} y={0} width={400} height={540} fill="transparent" />
          {has('lever') && (
            <g pointerEvents="none">
              <rect x={PIVOT.x - 8} y={PIVOT.y + 8} width={16} height={300} rx={4} fill="#7D8590" />
              <rect x={PIVOT.x - 70} y={PIVOT.y + 298} width={140} height={14} rx={5} fill="#4A4F57" />
              <circle cx={PIVOT.x} cy={PIVOT.y} r={5} fill="#23211E" />
              <line x1={beamL.x} y1={beamL.y} x2={beamR.x} y2={beamR.y} stroke="#23211E" strokeWidth={8} strokeLinecap="round" />
              {Array.from({ length: ARM_MAX / ARM_STEP }, (_, i) => i + 1).map((i) => {
                const arm = i * ARM_STEP;
                return ['left', 'right'].map((side) => {
                  const p = hookPt(side as 'left' | 'right', arm, angle);
                  return (
                    <g key={`${side}${arm}`}>
                      <line x1={p.x} y1={p.y - 5} x2={p.x} y2={p.y + 5} stroke="#5B6470" strokeWidth={1.2} />
                      {arm % 10 === 0 && (
                        <text x={p.x} y={p.y + (side === 'left' ? 14 : -8)} fontSize={7} textAnchor="middle" fill="#5B6470">
                          {arm}
                        </text>
                      )}
                    </g>
                  );
                });
              })}
            </g>
          )}
          {state.left && !drag && <WeightTag {...hookPt('left', state.left.arm, angle)} f={state.left.force} />}
          {state.right && !drag && <WeightTag {...hookPt('right', state.right.arm, angle)} f={state.right.force} />}
          {has('weights') && (
            <g pointerEvents="none">
              {RACK.map((r) => !usedForces().has(r.f) && <WeightTag key={r.f} x={r.x} y={r.y} f={r.f} />)}
            </g>
          )}
          {has('ruler') && <Ruler x={24} y={RULER_Y} length={ARM_MAX * PX} spec={SPEC} />}
          {drag?.snap && <circle cx={drag.snap.x} cy={drag.snap.y} r={22} fill="none" stroke="#FF5B3A" strokeWidth={2} strokeDasharray="4 4" pointerEvents="none" />}
          {drag && <WeightTag x={drag.x} y={drag.y} f={drag.f} ghost hot={!!drag.snap} />}
        </g>
      </LabStage>
      <KitTray items={KIT} placed={state.placed} readOnly={readOnly} onToggle={(id) => setState((s) => ({ ...s, placed: toggle(s.placed, id), left: null, right: null }))}>
        <Controls>
          <button
            className="btn small ghost"
            disabled={readOnly || !ready}
            onClick={() => setState((s) => ({ ...s, left: { force: 2, arm: 15 }, right: { force: 1, arm: 30 } }))}
          >
            2 Н · 15 / 1 Н · 30
          </button>
          <button
            className="btn small ghost"
            disabled={readOnly || !ready}
            onClick={() => setState((s) => ({ ...s, left: { force: 3, arm: 10 }, right: { force: 2, arm: 15 } }))}
          >
            3 Н · 10 / 2 Н · 15
          </button>
          <button className="btn small ghost" disabled={readOnly || !state.left} onClick={() => clearSide('left')}>
            Снять слева
          </button>
          <button className="btn small ghost" disabled={readOnly || !state.right} onClick={() => clearSide('right')}>
            Снять справа
          </button>
        </Controls>
      </KitTray>
    </>
  );
}

export const LEVER: LabModule<State> = {
  id: 'ix-7',
  grade: 'IX',
  n: 7,
  title: 'Проверка условия равновесия рычага',
  short: 'Рычаг',
  goal: 'Проверить, что рычаг в равновесии, когда моменты сил слева и справа равны.',
  steps: [
    'Поставь рычаг, грузы и линейку.',
    'Повесь слева и справа грузы разной силы.',
    'Двигай грузы по плечам, пока рычаг не станет горизонтальным.',
    'Запиши силы и плечи, найди $M_1 = F_1 l_1$ и $M_2 = F_2 l_2$.',
    'Повтори с другой парой грузов.',
  ],
  equipment: [
    { title: 'Рычаг на штативе', note: 'деления 5 см' },
    { title: 'Набор грузов', note: '1 Н, 2 Н, 3 Н' },
    { title: 'Линейка', note: '0…40 см' },
  ],
  initial: { placed: [], left: null, right: null },
  Bench: LeverBench,
  notebook: {
    trial: { label: 'опыт' },
    columns: [
      { key: 'F1', label: 'F_1', unit: 'Н', digits: 0, tol: 0.1 },
      { key: 'l1', label: 'l_1', unit: 'см', digits: 0, tol: 2.5 },
      { key: 'F2', label: 'F_2', unit: 'Н', digits: 0, tol: 0.1 },
      { key: 'l2', label: 'l_2', unit: 'см', digits: 0, tol: 2.5 },
    ],
    derived: [
      { key: 'M1', label: 'M_1', unit: 'Н·м', digits: 2, formula: 'M_1 = F_1 l_1', calc: (v) => moment(v.F1, v.l1), rel: 0.04 },
      { key: 'M2', label: 'M_2', unit: 'Н·м', digits: 2, formula: 'M_2 = F_2 l_2', calc: (v) => moment(v.F2, v.l2), rel: 0.04 },
    ],
    minRows: 2,
    conclusion: 'в равновесии моменты равны: F₁l₁ = F₂l₂.',
  },
  slip: (page: Page) => {
    if (!page.rows.length) return page;
    const rows = page.rows.map((r) => ({ ...r, values: { ...r.values } }));
    const last = rows[rows.length - 1].values;
    last.l2 = last.l2 + ARM_STEP;
    last.M2 = Math.round(moment(last.F2, last.l2) * 100) / 100;
    return { rows };
  },
};

export { moment, balanced, LEVER_WEIGHTS };