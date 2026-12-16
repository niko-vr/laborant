import { useEffect, useRef, useState } from 'react';
import { Handle } from '../../input/Handle';
import { buzz, clamp, quantize, useDrag } from '../../input/drag';
import { Ruler } from '../../instruments/Ruler';
import { Zoom } from '../../instruments/Zoom';
import { Controls, KitTray, LabStage, toggle } from '../kit';
import type { Page } from '../notebook';
import type { BenchProps, LabModule } from '../types';
import { WAVELENGTH, lambdaNm, xAt } from './wavelength.physics';

type State = { placed: string[]; L: number; order: number; laser: boolean };

const KIT = [
  { id: 'grating', title: 'Решётка' },
  { id: 'laser', title: 'Лазер' },
  { id: 'screen', title: 'Экран со шкалой' },
];

const GRATING_X = 88;
const BEAM_Y = 248;
const SCREEN_SPEC = { min: 0, max: 20, minor: 0.1, major: 1, mid: 0.5 };
const PX_CM = 7;
const L_AT_0_5 = 120;
const L_AT_2 = 340;

const screenBaseX = (L: number) => L_AT_0_5 + ((L - 0.5) / (2 - 0.5)) * (L_AT_2 - L_AT_0_5);

function Bench({ state, setState, log, readOnly }: BenchProps<State>) {
  const svg = useRef<SVGSVGElement>(null);
  const has = (id: string) => state.placed.includes(id);
  const ready = has('grating') && has('laser') && has('screen');
  const L = clamp(state.L, WAVELENGTH.lMin, WAVELENGTH.lMax);
  const order = state.order === 2 ? 2 : 1;
  const sx = screenBaseX(L);
  const xM = xAt(order, L);
  const xCm = xM * 100;
  const spotX = sx + xCm * PX_CM;
  const [zoom, setZoom] = useState(false);
  const [dragScreen, setDragScreen] = useState(false);

  const rulerLen = SCREEN_SPEC.max * PX_CM;

  useEffect(() => {
    if (!ready || !state.laser) return;
    const t = window.setTimeout(() => {
      const trial = `k=${order},L=${L.toFixed(1)}`;
      log({ key: 'k', value: order, trial });
      log({ key: 'L', value: L, trial });
      log({ key: 'x', value: Math.round(xCm * 10) / 10, trial });
    }, 900);
    return () => window.clearTimeout(t);
  }, [ready, state.laser, order, L, xCm, log]);

  const setL = (m: number) => {
    setState((s) => ({ ...s, L: clamp(quantize(m, WAVELENGTH.lStep, WAVELENGTH.lMin), WAVELENGTH.lMin, WAVELENGTH.lMax) }));
    buzz(10);
  };

  const onScene = useDrag<'screen'>(svg, {
    disabled: readOnly || !ready,
    start: (p) => {
      if (Math.abs(p.x - sx) < 32 && Math.abs(p.y - BEAM_Y) < 70) return 'screen';
      return false;
    },
    move: (p) => {
      setDragScreen(true);
      const ratio = clamp((p.x - L_AT_0_5) / (L_AT_2 - L_AT_0_5), 0, 1);
      setL(WAVELENGTH.lMin + ratio * (WAVELENGTH.lMax - WAVELENGTH.lMin));
    },
    end: () => setDragScreen(false),
  });

  let coach: string | null = null;
  if (!ready) coach = 'Поставь решётку, лазер и экран';
  else if (!state.laser) coach = 'Включи лазер';
  else coach = 'Увеличь шкалу экрана и сними положение максимума';

  return (
    <>
      <LabStage ref={svg} viewBox="0 0 400 540" label="Дифракционная решётка" coach={coach} readOnly={readOnly}>
        <rect width={400} height={540} fill="#F6EEDC" />
        <g onPointerDown={onScene}>
          {has('laser') && (
            <g pointerEvents="none">
              <rect x={28} y={BEAM_Y - 18} width={42} height={36} rx={5} fill="#4A4F57" />
              <circle cx={70} cy={BEAM_Y} r={5} fill="#E5484D" />
            </g>
          )}
          {has('grating') && (
            <g pointerEvents="none">
              <rect x={GRATING_X - 4} y={BEAM_Y - 30} width={8} height={60} rx={2} fill="#7D8590" />
              <text x={GRATING_X} y={BEAM_Y + 48} fontSize={9} textAnchor="middle" fill="#5B6470">
                d = 0,01 мм
              </text>
            </g>
          )}
          {ready && state.laser && (
            <g pointerEvents="none">
              <line x1={70} y1={BEAM_Y} x2={GRATING_X - 6} y2={BEAM_Y} stroke="#E5484D" strokeWidth={2} opacity={0.9} />
              <line x1={GRATING_X + 6} y1={BEAM_Y} x2={sx - 6} y2={BEAM_Y} stroke="#E5484D" strokeWidth={1.2} opacity={0.35} />
              <circle cx={spotX} cy={BEAM_Y} r={5} fill="#FF5B3A" opacity={0.9} />
              <circle cx={sx - spotX + sx} cy={BEAM_Y} r={4} fill="#FF5B3A" opacity={0.5} />
            </g>
          )}
          {has('screen') && (
            <Handle x={sx} y={BEAM_Y} label="Расстояние до экрана" value={L} min={WAVELENGTH.lMin} max={WAVELENGTH.lMax} step={0.1} disabled={readOnly || !ready} onChange={setL}>
              <g pointerEvents="none">
                <rect x={sx - 8} y={BEAM_Y - 52} width={16} height={104} rx={3} fill="#F6EEDC" stroke="#5B6470" strokeWidth={1.4} />
                <g onClick={(e) => { e.stopPropagation(); !readOnly && setZoom(true); }} style={{ cursor: 'zoom-in' }}>
                  <rect x={sx - 36} y={BEAM_Y - 8} width={72} height={20} fill="transparent" />
                </g>
                <Ruler x={sx - rulerLen / 2} y={BEAM_Y + 10} length={rulerLen} spec={SCREEN_SPEC} size={0.55} />
                <line x1={sx} x2={sx} y1={BEAM_Y - 50} y2={BEAM_Y + 50} stroke="#E5484D" strokeWidth={1} strokeDasharray="2 3" opacity={0.5} />
              </g>
            </Handle>
          )}
        </g>
        {dragScreen && (
          <text x={200} y={420} fontSize={10} textAnchor="middle" fill="#8A6A2E" pointerEvents="none">
            Тяни экран вдоль луча, чтобы изменить L
          </text>
        )}
      </LabStage>
      <KitTray items={KIT} placed={state.placed} readOnly={readOnly} onToggle={(id) => setState((s) => ({ ...s, placed: toggle(s.placed, id), laser: id === 'laser' ? false : s.laser }))}>
        <Controls>
          <button className="btn small" disabled={readOnly || !ready} onClick={() => setState((s) => ({ ...s, laser: !s.laser }))}>
            {state.laser ? 'Выключить лазер' : 'Включить лазер'}
          </button>
          <button className="btn small ghost" disabled={readOnly || !ready} onClick={() => setState((s) => ({ ...s, order: 1 }))}>
            k = 1
          </button>
          <button className="btn small ghost" disabled={readOnly || !ready} onClick={() => setState((s) => ({ ...s, order: 2 }))}>
            k = 2
          </button>
          <button className="btn small ghost" disabled={readOnly || !ready || !state.laser} onClick={() => setZoom(true)}>
            Шкала
          </button>
        </Controls>
      </KitTray>
      <Zoom
        open={zoom}
        title="Шкала экрана у максимума"
        viewBox={`${spotX - 48} ${BEAM_Y - 20} 96 56`}
        onClose={() => setZoom(false)}
      >
        <rect x={spotX - 56} y={BEAM_Y - 28} width={112} height={64} fill="#F6EEDC" />
        <Ruler x={sx - rulerLen / 2} y={BEAM_Y + 10} length={rulerLen} spec={SCREEN_SPEC} size={1.35} />
        <line x1={spotX} x2={spotX} y1={BEAM_Y - 24} y2={BEAM_Y + 28} stroke="#FF5B3A" strokeWidth={2.5} />
        <line x1={sx} x2={sx} y1={BEAM_Y - 24} y2={BEAM_Y + 28} stroke="#E5484D" strokeWidth={1.2} strokeDasharray="3 3" />
      </Zoom>
    </>
  );
}

export const XI_4: LabModule<State> = {
  id: 'xi-4',
  grade: 'XI',
  n: 4,
  title: 'Измерение длины световой волны с помощью дифракционной решетки',
  short: 'Решётка и лазер',
  goal: 'Измерить длину световой волны по положению дифракционных максимумов.',
  steps: [
    'Поставь решётку, лазер и экран со шкалой.',
    'Включи лазер и выбери порядок максимума $k$.',
    'Отодвинь экран на расстояние $L$ и сними $L$ по линейке стола.',
    'По шкале экрана (через увеличение) запиши смещение максимума $x$ от центра.',
    'Повтори для другого $k$ или другого $L$.',
    'Посчитай $\\lambda = \\frac{d x}{k L}$ и сравни опыты.',
  ],
  equipment: [
    { title: 'Дифракционная решётка', note: 'd = 0,01 мм' },
    { title: 'Лазер', note: 'красный свет' },
    { title: 'Экран со шкалой', note: 'сантиметры, цена 1 мм' },
    { title: 'Линейка', note: 'расстояние L' },
  ],
  initial: { placed: [], L: 1, order: 1, laser: false },
  Bench,
  notebook: {
    columns: [
      { key: 'k', label: 'k', unit: '', digits: 0, tol: 0.1 },
      { key: 'L', label: 'L', unit: 'м', digits: 1, tol: 0.05 },
      { key: 'x', label: 'x', unit: 'см', digits: 1, tol: 0.2 },
    ],
    derived: [
      {
        key: 'lambda',
        label: '\\lambda',
        unit: 'нм',
        digits: 0,
        formula: '\\lambda = \\frac{d x}{k L}',
        calc: (v) => lambdaNm(v.k, v.L, v.x),
        rel: 0.05,
      },
    ],
    result: {
      key: 'lmean',
      label: '\\bar{\\lambda}',
      unit: 'нм',
      digits: 0,
      calc: (rows) => (rows.length ? rows.reduce((s, r) => s + (r.lambda ?? 0), 0) / rows.length : null),
      truth: WAVELENGTH.lambda * 1e9,
      rel: 0.06,
    },
    minRows: 2,
    conclusion: 'для разных k и L получается одна и та же длина волны λ ≈ 650 нм.',
  },
  slip: (page: Page) => {
    const rows = page.rows.map((r) => ({ ...r, values: { ...r.values } }));
    if (rows.length) {
      const v = rows[0].values;
      v.x = Math.round((v.x + 2) * 10) / 10;
      v.lambda = Math.round(lambdaNm(v.k, v.L, v.x) ?? 0);
    }
    const result = rows.length ? Math.round(rows.reduce((s, r) => s + (r.values.lambda ?? 0), 0) / rows.length) : undefined;
    return { rows, result };
  },
};