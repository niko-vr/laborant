import { useEffect, useRef, useState } from 'react';
import { useSpring } from '../../bench/useSpring';
import { buzz, useDrag } from '../../input/drag';
import { Dynamometer } from '../../instruments/Dynamometer';
import { Controls, KitTray, LabStage, toggle } from '../kit';
import type { Page } from '../notebook';
import type { BenchProps, LabModule } from '../types';
import {
  DYNAMO,
  LIFT_H,
  LOAD_P,
  neededForce,
  ropeDistance,
  yankForce,
  type BlockMode,
} from './blocks.physics';

const SPEC = { min: 0, max: DYNAMO.max, minor: DYNAMO.minor, major: 1, mid: 0.5 };
const STAND = { x: 120, top: 70, base: 500 };
const FIXED = { x: 280, y: 95 };
const MOV_Y0 = 230;
const LOAD_X = 240;
const DYN_X = 60;
const DYN_LEN = 100;
const PX_M = 280;

type State = { placed: string[]; mode: BlockMode };

const KIT = [
  { id: 'stand', title: 'Штатив' },
  { id: 'blocks', title: 'Блоки' },
  { id: 'load', title: 'Груз' },
  { id: 'dynamo', title: 'Динамометр' },
];

function BlocksBench({ state, setState, log, readOnly }: BenchProps<State>) {
  const svg = useRef<SVGSVGElement>(null);
  const has = (id: string) => state.placed.includes(id);
  const ready = has('stand') && has('blocks') && has('load') && has('dynamo');
  const mode = state.mode;

  const [lift, setLift] = useState(0);
  const [yank, setYank] = useState(false);
  const dragging = useRef(false);
  const y0 = useRef(0);
  const lift0 = useRef(0);

  useEffect(() => {
    setLift(0);
    setYank(false);
  }, [mode]);

  const forceTarget = yank ? yankForce(mode) : lift > 0.02 ? neededForce(mode) : 0;
  const forceShown = useSpring(forceTarget, 0, DYNAMO.max);
  const loadY = MOV_Y0 - lift * PX_M;
  const movableY = loadY - 52;

  const lastLog = useRef('');
  useEffect(() => {
    if (!ready || lift < LIFT_H * 0.95) return;
    const trial = mode === 'fixed' ? 'неподвижный' : 'подвижный';
    if (lastLog.current === trial) return;
    const t = window.setTimeout(() => {
      lastLog.current = trial;
      const F = Math.round(neededForce(mode) * 10) / 10;
      log({ key: 'F', value: F, trial });
      log({ key: 's', value: Math.round(ropeDistance(mode) * 100) / 100, trial });
      log({ key: 'h', value: LIFT_H, trial });
      log({ key: 'P', value: LOAD_P, trial });
    }, 700);
    return () => window.clearTimeout(t);
  }, [lift, ready, mode, log]);

  const onDyn = useDrag(svg, {
    disabled: readOnly || !ready,
    start: (p) => {
      if (Math.abs(p.x - DYN_X) < 36 && p.y > 120 && p.y < 360) {
        dragging.current = true;
        y0.current = p.y;
        lift0.current = lift;
        setYank(false);
        return true;
      }
      return false;
    },
    move: (p) => {
      const dy = (y0.current - p.y) / PX_M;
      setLift(Math.max(0, Math.min(LIFT_H, lift0.current + dy)));
    },
    end: () => {
      dragging.current = false;
    },
    tap: () => setLift(0),
  });

  let coach: string | null = null;
  if (!ready) coach = 'Поставь штатив, блоки, груз и динамометр';
  else if (lift < 0.05) coach = 'Тяни динамометр вниз — подними груз равномерно';
  else if (lift < LIFT_H * 0.9) coach = 'Дотяни груз на высоту 30 см';
  else coach = 'Запиши F, путь верёвки s и высоту h';

  return (
    <>
      <LabStage ref={svg} viewBox="0 0 400 540" label="Штатив, блоки и груз" coach={coach} readOnly={readOnly}>
        <g>
          <rect x={0} y={0} width={400} height={540} fill="transparent" onPointerDown={onDyn} />
          {has('stand') && (
            <g pointerEvents="none">
              <rect x={STAND.x - 8} y={STAND.top} width={16} height={STAND.base - STAND.top} fill="#7D8590" />
              <rect x={STAND.x - 60} y={STAND.base} width={120} height={14} rx={5} fill="#4A4F57" />
              <line x1={STAND.x + 60} y1={STAND.top + 20} x2={FIXED.x} y2={FIXED.y} stroke="#5B6470" strokeWidth={2} />
            </g>
          )}
          {ready && (
            <g pointerEvents="none">
              <circle cx={FIXED.x} cy={FIXED.y} r={16} fill="#A7AFB8" stroke="#5B6470" strokeWidth={1.6} />
              {mode === 'movable' && <circle cx={LOAD_X} cy={movableY} r={14} fill="#A7AFB8" stroke="#5B6470" strokeWidth={1.6} />}
              <path
                d={
                  mode === 'fixed'
                    ? `M${DYN_X + 12} ${150} L${DYN_X + 12} ${250} L${FIXED.x} ${FIXED.y} L${FIXED.x} ${loadY}`
                    : `M${DYN_X + 12} ${150} L${DYN_X + 12} ${movableY} L${LOAD_X} ${movableY} L${LOAD_X + 40} ${movableY} L${LOAD_X + 40} ${STAND.top + 12} L${FIXED.x} ${FIXED.y}`
                }
                fill="none"
                stroke="#5B6470"
                strokeWidth={1.8}
              />
              <line x1={LOAD_X} y1={loadY} x2={LOAD_X} y2={loadY + 46} stroke="#5B6470" strokeWidth={1.6} />
              <rect x={LOAD_X - 26} y={loadY + 46} width={52} height={34} rx={5} fill="#F3D9A4" stroke="#8A6A2E" strokeWidth={1.4} />
              <text x={LOAD_X} y={loadY + 66} fontSize={9} fontWeight={800} textAnchor="middle" fill="#3D3428">
                2 Н
              </text>
              <Dynamometer x={DYN_X} y={90} length={DYN_LEN} spec={SPEC} value={forceShown} />
            </g>
          )}
        </g>
      </LabStage>
      <KitTray items={KIT} placed={state.placed} readOnly={readOnly} onToggle={(id) => setState((s) => ({ ...s, placed: toggle(s.placed, id) }))}>
        <Controls>
          <button className={`btn small${mode === 'fixed' ? '' : ' ghost'}`} disabled={readOnly || !has('blocks')} onClick={() => setState((s) => ({ ...s, mode: 'fixed' }))}>
            Неподвижный
          </button>
          <button className={`btn small${mode === 'movable' ? '' : ' ghost'}`} disabled={readOnly || !has('blocks')} onClick={() => setState((s) => ({ ...s, mode: 'movable' }))}>
            Подвижный
          </button>
          <button className="btn small ghost" disabled={readOnly || !ready} onClick={() => { setYank(true); buzz(10); }}>
            Рывок
          </button>
          <button className="btn small" disabled={readOnly || !ready} onClick={() => { setLift(LIFT_H); setYank(false); buzz(10); }}>
            Поднять равномерно
          </button>
          <button className="btn small ghost" disabled={readOnly || lift < 0.01} onClick={() => setLift(0)}>
            Опустить
          </button>
        </Controls>
      </KitTray>
    </>
  );
}

export const BLOCKS: LabModule<State> = {
  id: 'ix-8',
  grade: 'IX',
  n: 8,
  title: 'Изучение неподвижного и подвижного блоков',
  short: 'Блоки',
  goal: 'Сравнить силу и путь для неподвижного и подвижного блоков.',
  steps: [
    'Поставь штатив, блоки, груз и динамометр.',
    'Подними груз через неподвижный блок и запиши F, s и h.',
    'Повтори с подвижным блоком.',
    'Сравни выигрыш в силе и проигрыш в пути.',
  ],
  equipment: [
    { title: 'Штатив', note: 'с крючком' },
    { title: 'Блоки', note: 'неподвижный и подвижный' },
    { title: 'Груз', note: '2 Н' },
    { title: 'Динамометр', note: '0…5 Н, 0,1 Н' },
  ],
  initial: { placed: [], mode: 'fixed' },
  Bench: BlocksBench,
  notebook: {
    trial: { label: 'блок' },
    columns: [
      { key: 'P', label: 'P', unit: 'Н', digits: 1, tol: 0.1 },
      { key: 'F', label: 'F', unit: 'Н', digits: 1, tol: 0.1 },
      { key: 's', label: 's', unit: 'м', digits: 2, tol: 0.03 },
      { key: 'h', label: 'h', unit: 'м', digits: 2, tol: 0.03 },
    ],
    derived: [
      {
        key: 'k',
        label: 'P/F',
        unit: '',
        digits: 2,
        formula: 'P/F',
        calc: (v) => (v.F > 0 ? v.P / v.F : null),
        rel: 0.06,
      },
    ],
    minRows: 2,
    conclusion: 'подвижный блок даёт выигрыш в силе, но верёвку тянут вдвое длиннее.',
  },
  slip: (page: Page) => {
    const rows = page.rows.map((r) => ({ ...r, values: { ...r.values } }));
    const mov = rows.find((r) => r.trial?.includes('подвиж')) ?? rows[rows.length - 1];
    if (mov) {
      mov.values.F = 2;
      mov.values.k = Math.round((mov.values.P / mov.values.F) * 100) / 100;
    }
    return { rows };
  },
};

export { neededForce, ropeDistance, LOAD_P };