import { useEffect, useRef, useState } from 'react';
import { useSpring } from '../../bench/useSpring';
import { buzz, useDrag } from '../../input/drag';
import { Dynamometer } from '../../instruments/Dynamometer';
import { Controls, KitTray, LabStage, toggle } from '../kit';
import type { Page } from '../notebook';
import type { BenchProps, LabModule } from '../types';
import { dialForce as dialF } from './friction.physics';
import {
  DYNAMO,
  LOADS,
  SURFACES,
  frictionForce,
  motionState,
  muOf,
  totalMass,
} from './sliding.physics';

const SPEC = { min: 0, max: DYNAMO.max, minor: DYNAMO.minor, major: 1, mid: 0.5 };
const BOARD = { x: 28, y: 368, w: 344, h: 46 };
const BLOCK_W = 58;
const BLOCK_H = 38;
const DYN_LEN = 110;
const DYN_Y = 200;
const BLOCK_X0 = BOARD.x + 40;

type State = { placed: string[]; surface: number; load: number };

const KIT = [
  { id: 'board', title: 'Доска' },
  { id: 'block', title: 'Брусок' },
  { id: 'dynamo', title: 'Динамометр' },
  { id: 'weights', title: 'Набор грузов' },
];

function SlidingBench({ state, setState, log, readOnly }: BenchProps<State>) {
  const svg = useRef<SVGSVGElement>(null);
  const has = (id: string) => state.placed.includes(id);
  const ready = has('board') && has('block') && has('dynamo');
  const mass = totalMass(state.load);
  const surface = SURFACES[0];
  const mu = surface.mu;
  const need = frictionForce(mu, mass);

  const [pullF, setPullF] = useState(0);
  const [shift, setShift] = useState(0);
  const dragging = useRef(false);
  const drag0 = useRef(0);
  const force0 = useRef(0);

  useEffect(() => {
    setPullF(0);
    setShift(0);
  }, [state.surface, state.load]);

  useEffect(() => {
    let raf = 0;
    const loop = () => {
      const st = motionState(pullF, mu, mass);
      setShift((s) => {
        if (st === 'still') return s;
        const target = st === 'uniform' ? 56 : st === 'fast' ? Math.min(90, s + 0.8) : s;
        return target;
      });
      raf = requestAnimationFrame(loop);
    };
    raf = requestAnimationFrame(loop);
    return () => cancelAnimationFrame(raf);
  }, [pullF, mu, mass]);

  const lastLog = useRef('');
  useEffect(() => {
    if (!ready) return;
    const st = motionState(pullF, mu, mass);
    if (st !== 'uniform') return;
    const trial = `${surface.name}, ${Math.round(LOADS[state.load] * 1000)} г`;
    if (lastLog.current === trial) return;
    const t = window.setTimeout(() => {
      if (motionState(pullF, mu, mass) !== 'uniform') return;
      lastLog.current = trial;
      log({ key: 'm', value: mass, trial });
      log({ key: 'F', value: Math.round(pullF * 100) / 100, trial });
    }, 900);
    return () => window.clearTimeout(t);
  }, [pullF, ready, state.surface, state.load, mass, mu, surface.name, log]);

  const bx = BLOCK_X0 + shift;
  const dynX = bx + BLOCK_W + 48;
  const forceShown = useSpring(dialF(pullF), 0, DYNAMO.max);

  const onDyn = useDrag(svg, {
    disabled: readOnly || !ready,
    start: (p) => {
      if (Math.abs(p.x - dynX) < 42 && p.y > DYN_Y - 20 && p.y < DYN_Y + DYN_LEN + 40) {
        drag0.current = p.x;
        force0.current = pullF;
        dragging.current = true;
        return true;
      }
      return false;
    },
    move: (p) => {
      const dx = (p.x - drag0.current) / 58;
      setPullF(Math.max(0, Math.min(DYNAMO.max, force0.current + dx)));
    },
    end: () => {
      dragging.current = false;
    },
    tap: () => {
      setPullF(0);
      buzz(8);
    },
  });

  const st = motionState(pullF, mu, mass);
  let coach: string | null = null;
  if (!ready) coach = 'Поставь доску, брусок и динамометр';
  else if (!has('weights')) coach = 'Возьми грузы';
  else if (pullF < 0.05) coach = 'Тяни динамометр вправо — подбери силу тяги';
  else if (st === 'still') coach = 'Силы мало — увеличь тягу, брусок стоит';
  else if (st === 'fast') coach = 'Тянешь слишком сильно — брусок ускоряется';
  else coach = 'Равномерно — запиши F и найди μ';

  return (
    <>
      <LabStage ref={svg} viewBox="0 0 400 540" label="Доска, брусок и динамометр" coach={coach} readOnly={readOnly}>
        <g>
          <rect x={0} y={0} width={400} height={540} fill="transparent" onPointerDown={onDyn} />
          {has('board') && (
            <g pointerEvents="none">
              <rect x={BOARD.x} y={BOARD.y} width={BOARD.w} height={BOARD.h} rx={6} fill={surface.color} stroke="#5B6470" strokeWidth={1.4} />
              <text x={BOARD.x + 8} y={BOARD.y + 14} fontSize={9} fontWeight={700} fill="#3D3428">
                {surface.name}
              </text>
            </g>
          )}
          {ready && (
            <g pointerEvents="none">
              <rect x={bx} y={BOARD.y - BLOCK_H} width={BLOCK_W} height={BLOCK_H} rx={5} fill="#A7AFB8" stroke="#5B6470" strokeWidth={1.4} />
              <text x={bx + BLOCK_W / 2} y={BOARD.y - BLOCK_H / 2 + 3} fontSize={9} fontWeight={800} textAnchor="middle" fill="#2B2E33">
                {Math.round(mass * 1000)} г
              </text>
              <line x1={bx + BLOCK_W} y1={BOARD.y - BLOCK_H / 2} x2={dynX - 14} y2={DYN_Y + 8} stroke="#5B6470" strokeWidth={1.6} />
              <Dynamometer x={dynX} y={DYN_Y} length={DYN_LEN} spec={SPEC} value={forceShown} />
            </g>
          )}
        </g>
      </LabStage>
      <KitTray items={KIT} placed={state.placed} readOnly={readOnly} onToggle={(id) => setState((s) => ({ ...s, placed: toggle(s.placed, id) }))}>
        <Controls>
          {LOADS.map((l, i) => (
            <button key={l} className={`btn small${state.load === i ? '' : ' ghost'}`} disabled={readOnly || !has('weights')} onClick={() => setState((st) => ({ ...st, load: i }))}>
              {l * 1000} г
            </button>
          ))}
          <button className="btn small ghost" disabled={readOnly || !ready} onClick={() => setPullF(Math.round(need * 100) / 100)}>
            Равномерно
          </button>
        </Controls>
      </KitTray>
    </>
  );
}

export const SLIDING: LabModule<State> = {
  id: 'ix-5',
  grade: 'IX',
  n: 5,
  title: 'Измерение коэффициента трения скольжения',
  short: 'μ скольжения',
  goal: 'Измерить коэффициент трения скольжения на разных поверхностях и при разной нагрузке.',
  steps: [
    'Поставь доску, брусок, динамометр и грузы.',
    'Выбери поверхность и груз на бруске.',
    'Подбери силу тяги так, чтобы брусок шёл равномерно.',
    'Запиши F и найди $μ = \\frac{F}{mg}$.',
    'Повтори на другой поверхности.',
  ],
  equipment: [
    { title: 'Доска', note: 'три поверхности' },
    { title: 'Брусок', note: '0,2 кг' },
    { title: 'Динамометр', note: '0…5 Н, 0,1 Н' },
    { title: 'Набор грузов', note: '100, 200 г' },
  ],
  initial: { placed: [], surface: 0, load: 0 },
  Bench: SlidingBench,
  notebook: {
    trial: { label: 'опыт' },
    columns: [
      { key: 'm', label: 'm', unit: 'кг', digits: 2, tol: 0.01 },
      { key: 'F', label: 'F', unit: 'Н', digits: 2, tol: 0.05 },
    ],
    derived: [
      {
        key: 'mu',
        label: 'μ',
        unit: '',
        digits: 2,
        formula: 'μ = \\frac{F}{mg}',
        calc: (v) => (v.m > 0 ? muOf(v.F, v.m) : null),
        rel: 0.05,
      },
    ],
    result: {
      key: 'muMean',
      label: '\\bar{μ}',
      unit: '',
      digits: 2,
      formula: 'среднее μ',
      calc: (rows) => (rows.length ? rows.reduce((s, r) => s + r.mu, 0) / rows.length : null),
      truth: 0.3,
      rel: 0.15,
    },
    minRows: 3,
    conclusion: 'μ не зависит от нормальной силы; на гладкой поверхности μ меньше.',
  },
  slip: (page: Page) => {
    const rows = page.rows.map((r) => ({ ...r, values: { ...r.values } }));
    if (!rows.length) return page;
    const last = rows[rows.length - 1].values;
    last.F = Math.round((last.F + 0.35) * 100) / 100;
    last.mu = Math.round(muOf(last.F, last.m) * 100) / 100;
    return { rows, result: page.result };
  },
};

export { muOf, frictionForce };