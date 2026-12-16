import { useEffect, useRef, useState } from 'react';
import { useSpring } from '../../bench/useSpring';
import { buzz, useDrag } from '../../input/drag';
import { Dynamometer } from '../../instruments/Dynamometer';
import { Controls, KitTray, LabStage, toggle } from '../kit';
import type { Page } from '../notebook';
import type { BenchProps, LabModule } from '../types';
import {
  DYNAMO,
  LOADS,
  SURFACES,
  TRAVEL_M,
  dialForce,
  kineticForce,
  muOf,
  pullStep,
  totalMass,
  type PullState,
} from './friction.physics';

const SPEC = { min: 0, max: DYNAMO.max, minor: DYNAMO.minor, major: 1, mid: 0.5 };
const BOARD = { x: 28, y: 368, w: 344, h: 46 };
const BLOCK_W = 58;
const BLOCK_H = 38;
const PX_M = (BOARD.w - 28 - BLOCK_W) / TRAVEL_M;
const DYN_LEN = 110;
const DYN_Y = 200;

type State = { placed: string[]; surface: number; load: number };

const KIT = [
  { id: 'board', title: 'Доска' },
  { id: 'block', title: 'Брусок' },
  { id: 'dynamo', title: 'Динамометр' },
  { id: 'weights', title: 'Набор грузов' },
];

function blockX(m: number) {
  return BOARD.x + 14 + m * PX_M;
}

function FrictionBench({ state, setState, log, readOnly }: BenchProps<State>) {
  const svg = useRef<SVGSVGElement>(null);
  const has = (id: string) => state.placed.includes(id);
  const ready = has('board') && has('block') && has('dynamo');
  const mass = totalMass(state.load);
  const [pull, setPull] = useState<PullState>({ x: 0, v: 0, force: 0 });
  const target = useRef(0);
  const dragging = useRef(false);
  const dragX0 = useRef(0);
  const target0 = useRef(0);
  const moved = useRef(false);
  const params = { surface: state.surface, load: state.load };

  useEffect(() => {
    setPull({ x: 0, v: 0, force: 0 });
    target.current = 0;
    moved.current = false;
  }, [state.surface, state.load]);

  const loopLast = useRef(performance.now());
  useEffect(() => {
    let raf = 0;
    const loop = (now: number) => {
      const dt = Math.min(0.05, Math.max(0.001, (now - loopLast.current) / 1000));
      loopLast.current = now;
      setPull((prev) => {
        if (!dragging.current && Math.abs(prev.v) < 0.004 && Math.abs(target.current - prev.x) < 1e-4) return prev;
        const next = pullStep(prev, target.current, params, dt);
        if (Math.abs(next.v) > 0.012) moved.current = true;
        return next;
      });
      raf = requestAnimationFrame(loop);
    };
    raf = requestAnimationFrame(loop);
    return () => cancelAnimationFrame(raf);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [state.surface, state.load]);

  const lastLog = useRef('');
  useEffect(() => {
    const Fk = kineticForce(params);
    const moving = Math.abs(pull.v) > 0.02 && Math.abs(pull.v) < 0.45;
    const kinetic = moving && Math.abs(Math.abs(pull.force) - Fk) < 0.06;
    if (!ready || !kinetic) return;
    const trial = trialKey(state.surface, state.load);
    if (lastLog.current === trial) return;
    const t = window.setTimeout(() => {
      lastLog.current = trial;
      const F = dialForce(Fk);
      log({ key: 'm', value: mass, trial });
      log({ key: 'F', value: F, trial });
    }, 900);
    return () => window.clearTimeout(t);
  }, [pull.v, pull.force, ready, state.surface, state.load, mass, log, params]);

  const bx = blockX(pull.x);
  const by = BOARD.y - BLOCK_H;
  const dynX = bx + BLOCK_W + 48;
  const forceShown = useSpring(dialForce(Math.abs(pull.force)), 0, DYNAMO.max);

  const resetPull = () => {
    target.current = 0;
    setPull({ x: 0, v: 0, force: 0 });
    moved.current = false;
    buzz(8);
  };

  const onDyn = useDrag(svg, {
    disabled: readOnly || !ready,
    start: (p) => {
      if (Math.abs(p.x - dynX) < 42 && p.y > DYN_Y - 20 && p.y < DYN_Y + DYN_LEN + 40) {
        dragX0.current = p.x;
        target0.current = target.current;
        dragging.current = true;
        return true;
      }
      return false;
    },
    move: (p) => {
      const dx = (p.x - dragX0.current) / (PX_M * 0.45);
      target.current = Math.max(0, Math.min(TRAVEL_M, target0.current + dx));
    },
    end: () => {
      dragging.current = false;
    },
    tap: () => resetPull(),
  });

  const surface = SURFACES[state.surface];
  const Fk = kineticForce(params);
  const canLog = Math.abs(pull.v) > 0.02 || (Math.abs(pull.force) > 0.05 && Math.abs(Math.abs(pull.force) - Fk) < 0.08);
  const takeReading = () => {
    if (!canLog) return;
    const trial = trialKey(state.surface, state.load);
    log({ key: 'm', value: mass, trial });
    log({ key: 'F', value: dialForce(Fk), trial });
    buzz(10);
  };

  let coach: string | null = null;
  if (!ready) coach = 'Поставь доску, брусок и динамометр';
  else if (!has('weights')) coach = 'Возьми набор грузов с полки';
  else if (!moved.current) coach = 'Тяни брусок за динамометр ровно вправо';
  else if (Math.abs(pull.v) > 0.02) coach = 'Держи равномерное движение — запиши показание';
  else coach = 'Смени груз или поверхность и повтори опыт';

  return (
    <>
      <LabStage ref={svg} viewBox="0 0 400 540" label="Доска, брусок, груз и динамометр" coach={coach} readOnly={readOnly}>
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
              <rect x={bx} y={by} width={BLOCK_W} height={BLOCK_H} rx={5} fill="#A7AFB8" stroke="#5B6470" strokeWidth={1.4} />
              <text x={bx + BLOCK_W / 2} y={by + BLOCK_H / 2 + 3} fontSize={9} fontWeight={800} textAnchor="middle" fill="#2B2E33">
                {Math.round(mass * 1000)} г
              </text>
              <line x1={bx + BLOCK_W} y1={by + BLOCK_H / 2} x2={dynX - 14} y2={DYN_Y + 8} stroke="#5B6470" strokeWidth={1.6} />
              <Dynamometer x={dynX} y={DYN_Y} length={DYN_LEN} spec={SPEC} value={forceShown} />
              {Math.abs(pull.v) < 0.012 && pull.force > 0.05 && (
                <text x={dynX + 50} y={DYN_Y + 40} fontSize={8.5} fill="#5B6470">
                  покой
                </text>
              )}
            </g>
          )}
          {has('weights') && (
            <g pointerEvents="none">
              <rect x={300} y={468} width={72} height={12} rx={3} fill="#8A6A2E" />
              {[0, 1, 2].map((i) => (
                <rect
                  key={i}
                  x={308 + i * 22}
                  y={446 - (state.load < i + 1 ? 0 : 0)}
                  width={18}
                  height={14}
                  rx={3}
                  fill="#A7AFB8"
                  stroke="#5B6470"
                  opacity={state.load === i ? 0.35 : 1}
                />
              ))}
              <text x={336} y={492} fontSize={8} textAnchor="middle" fill="#5B6470">
                грузы
              </text>
            </g>
          )}
        </g>
      </LabStage>
      <KitTray
        items={KIT}
        placed={state.placed}
        readOnly={readOnly}
        onToggle={(id) =>
          setState((s) => ({
            ...s,
            placed: toggle(s.placed, id),
            load: id === 'board' || id === 'block' || id === 'weights' ? 0 : s.load,
          }))
        }
      >
        <Controls>
          {SURFACES.map((s, i) => (
            <button key={s.name} className={`btn small${state.surface === i ? '' : ' ghost'}`} disabled={readOnly || !has('board')} onClick={() => setState((st) => ({ ...st, surface: i }))}>
              {s.name}
            </button>
          ))}
          {LOADS.map((l, i) => (
            <button key={l} className={`btn small${state.load === i ? '' : ' ghost'}`} disabled={readOnly || !has('weights')} onClick={() => setState((st) => ({ ...st, load: i }))}>
              {l * 1000} г
            </button>
          ))}
          <button className="btn small ghost" disabled={readOnly || !ready} onClick={resetPull}>
            Отпустить
          </button>
          <button className="btn small" disabled={readOnly || !ready || !canLog} onClick={takeReading}>
            Снять показание
          </button>
        </Controls>
      </KitTray>
    </>
  );
}

const trialKey = (surface: number, load: number) => `${SURFACES[surface].name}, ${Math.round(LOADS[load] * 1000)} г`;

export const FRICTION: LabModule<State> = {
  id: 'vii-6',
  grade: 'VII',
  n: 6,
  title: 'Изучение силы трения',
  short: 'Сила трения',
  goal: 'Сравнить силу трения при разной нагрузке и на разных поверхностях и найти коэффициент трения.',
  steps: [
    'Поставь доску, брусок, динамометр и грузы.',
    'Выбери поверхность доски и груз на бруске.',
    'Тяни брусок ровно вправо: при равномерном движении динамометр показывает силу трения.',
    'Запиши массу и силу, найди $μ = \\frac{F}{mg}$.',
    'Повтори на другой поверхности и сравни коэффициенты.',
  ],
  equipment: [
    { title: 'Доска', note: 'три поверхности' },
    { title: 'Брусок', note: '0,2 кг' },
    { title: 'Динамометр', note: '0…5 Н, 0,1 Н' },
    { title: 'Набор грузов', note: '100 г, 200 г' },
  ],
  initial: { placed: [], surface: 0, load: 0 },
  Bench: FrictionBench,
  notebook: {
    trial: { label: 'опыт' },
    columns: [
      { key: 'm', label: 'm', unit: 'кг', digits: 2, tol: 0.01 },
      { key: 'F', label: 'F', unit: 'Н', digits: 1, tol: 0.05 },
    ],
    derived: [
      {
        key: 'mu',
        label: 'μ',
        unit: '',
        digits: 2,
        formula: 'μ = \\frac{F}{mg}',
        calc: (v) => (v.m > 0 ? v.F / (v.m * 9.8) : null),
        rel: 0.06,
      },
    ],
    result: {
      key: 'muWood',
      label: 'μ_{дер}',
      unit: '',
      digits: 2,
      formula: 'среднее μ на дереве',
      calc: (rows) => {
        const w = rows.filter((r) => Math.abs(r.mu - 0.3) < 0.12);
        return w.length ? w.reduce((s, r) => s + r.mu, 0) / w.length : null;
      },
      truth: 0.3,
      rel: 0.12,
    },
    minRows: 3,
    conclusion: 'коэффициент трения зависит от рода поверхности; при движении F = μN.',
  },
  slip: (page: Page) => {
    if (!page.rows.length) return page;
    const rows = page.rows.map((r) => ({ ...r, values: { ...r.values } }));
    const last = rows[rows.length - 1].values;
    const staticF = kineticForce({ surface: 0, load: 1 }) * 1.25;
    last.F = Math.round(staticF * 10) / 10;
    last.mu = Math.round((last.F / (last.m * 9.8)) * 100) / 100;
    return { rows, result: page.result };
  },
};

export { muOf, kineticForce, trialKey };