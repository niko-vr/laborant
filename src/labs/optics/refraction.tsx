import { useEffect, useRef, useState } from 'react';
import { Handle } from '../../input/Handle';
import { buzz, clamp, quantize, useDrag } from '../../input/drag';
import { Zoom } from '../../instruments/Zoom';
import { Controls, KitTray, LabStage, toggle } from '../kit';
import type { Page } from '../notebook';
import type { BenchProps, LabModule } from '../types';
import { Protractor } from './Protractor';
import { REFRACTION, betaFor, indexFrom } from './refraction.physics';

type State = { placed: string[]; alpha: number; laser: boolean };

const KIT = [
  { id: 'plate', title: 'Стеклянная пластинка' },
  { id: 'protractor', title: 'Транспортир' },
  { id: 'laser', title: 'Лазер' },
];

const ENTRY = { x: 210, y: 210 };
const PLATE_W = 140;
const RAY_LEN = 150;

const rad = (deg: number) => (deg * Math.PI) / 180;

function Bench({ state, setState, log, readOnly }: BenchProps<State>) {
  const svg = useRef<SVGSVGElement>(null);
  const has = (id: string) => state.placed.includes(id);
  const ready = has('plate') && has('protractor') && has('laser');
  const alpha = clamp(
    quantize(state.alpha, REFRACTION.aStep, REFRACTION.aMin),
    REFRACTION.aMin,
    REFRACTION.aMax,
  );
  const beta = betaFor(alpha);
  const [zoom, setZoom] = useState(false);
  const [dragPin, setDragPin] = useState(false);

  const pin = {
    x: ENTRY.x - RAY_LEN * Math.sin(rad(alpha)),
    y: ENTRY.y - RAY_LEN * Math.cos(rad(alpha)),
  };
  const inside = {
    x: ENTRY.x + 70 * Math.sin(rad(beta)),
    y: ENTRY.y + 70 * Math.cos(rad(beta)),
  };

  useEffect(() => {
    if (!ready || !state.laser) return;
    const t = window.setTimeout(() => {
      const trial = `α=${alpha}`;
      log({ key: 'alpha', value: alpha, trial });
      log({ key: 'beta', value: Math.round(beta * 10) / 10, trial });
    }, 900);
    return () => window.clearTimeout(t);
  }, [ready, state.laser, alpha, beta, log]);

  const setAlpha = (deg: number) => {
    setState((s) => ({
      ...s,
      alpha: clamp(quantize(deg, REFRACTION.aStep, REFRACTION.aMin), REFRACTION.aMin, REFRACTION.aMax),
    }));
    buzz(10);
  };

  const onScene = useDrag<'pin'>(svg, {
    disabled: readOnly || !ready || !state.laser,
    start: (p) => {
      if (Math.hypot(p.x - pin.x, p.y - pin.y) < 30) return 'pin';
      return false;
    },
    move: (p) => {
      setDragPin(true);
      const dx = ENTRY.x - p.x;
      const dy = ENTRY.y - p.y;
      const deg = clamp((Math.atan2(dx, dy) * 180) / Math.PI, REFRACTION.aMin, REFRACTION.aMax);
      setAlpha(Math.round(deg / REFRACTION.aStep) * REFRACTION.aStep);
    },
    end: () => setDragPin(false),
  });

  let coach: string | null = null;
  if (!ready) coach = 'Поставь пластинку, транспортир и лазер';
  else if (!state.laser) coach = 'Включи лазер';
  else coach = 'Тяни красную метку луча или кнопки — задай угол падения α';

  return (
    <>
      <LabStage ref={svg} viewBox="0 0 400 540" label="Преломление на пластинке" coach={coach} readOnly={readOnly}>
        <rect width={400} height={540} fill="#F6EEDC" />
        <g onPointerDown={onScene}>
          {has('plate') && (
            <g pointerEvents="none">
              <rect x={ENTRY.x - PLATE_W / 2} y={ENTRY.y - 4} width={PLATE_W} height={58} rx={3} fill="rgba(120,200,255,0.25)" stroke="#5B6470" strokeWidth={1.4} />
            </g>
          )}
          {has('protractor') && <Protractor cx={ENTRY.x} cy={ENTRY.y + 6} r={78} />}
          {ready && state.laser && (
            <g pointerEvents="none">
              <line x1={pin.x} y1={pin.y} x2={ENTRY.x} y2={ENTRY.y} stroke="#E5484D" strokeWidth={2.2} />
              <line x1={ENTRY.x} y1={ENTRY.y} x2={inside.x} y2={inside.y} stroke="#E5484D" strokeWidth={2} opacity={0.85} />
            </g>
          )}
          {has('laser') && (
            <g pointerEvents="none">
              <rect x={36} y={ENTRY.y - 80} width={44} height={32} rx={4} fill="#4A4F57" />
            </g>
          )}
          {ready && state.laser && (
            <Handle x={pin.x} y={pin.y} label="Направление падающего луча" value={alpha} min={REFRACTION.aMin} max={REFRACTION.aMax} step={REFRACTION.aStep} disabled={readOnly} onChange={setAlpha}>
              <circle cx={pin.x} cy={pin.y} r={8} fill="#FF5B3A" stroke="#23211E" strokeWidth={1.2} />
            </Handle>
          )}
        </g>
        <g onClick={() => ready && state.laser && !readOnly && setZoom(true)} style={{ cursor: ready && state.laser ? 'zoom-in' : 'default' }}>
          <rect x={ENTRY.x - 95} y={ENTRY.y - 95} width={190} height={100} fill="transparent" />
          <text x={ENTRY.x} y={ENTRY.y + 92} fontSize={10} textAnchor="middle" fill="#8A6A2E">
            Коснись транспортира — увеличить
          </text>
        </g>
        {dragPin && (
          <text x={200} y={480} fontSize={10} textAnchor="middle" fill="#5B6470" pointerEvents="none">
            Угол падения меняй перетаскиванием метки
          </text>
        )}
      </LabStage>
      <KitTray items={KIT} placed={state.placed} readOnly={readOnly} onToggle={(id) => setState((s) => ({ ...s, placed: toggle(s.placed, id), laser: id === 'laser' ? false : s.laser }))}>
        <Controls>
          <button className="btn small" disabled={readOnly || !ready} onClick={() => setState((s) => ({ ...s, laser: !s.laser }))}>
            {state.laser ? 'Выключить лазер' : 'Включить лазер'}
          </button>
          <button className="btn small ghost" disabled={readOnly || !ready} onClick={() => setAlpha(alpha - REFRACTION.aStep)}>
            α −
          </button>
          <button className="btn small ghost" disabled={readOnly || !ready} onClick={() => setAlpha(alpha + REFRACTION.aStep)}>
            α +
          </button>
        </Controls>
      </KitTray>
      <Zoom open={zoom} title="Угол преломления β" viewBox={`${ENTRY.x - 110} ${ENTRY.y - 105} 220 120`} onClose={() => setZoom(false)}>
        <rect x={ENTRY.x - 118} y={ENTRY.y - 112} width={236} height={128} fill="#F6EEDC" />
        <Protractor cx={ENTRY.x} cy={ENTRY.y + 6} r={96} size={1.25} />
        {state.laser && (
          <>
            <line x1={pin.x} y1={pin.y} x2={ENTRY.x} y2={ENTRY.y} stroke="#E5484D" strokeWidth={2.8} />
            <line x1={ENTRY.x} y1={ENTRY.y} x2={inside.x} y2={inside.y} stroke="#E5484D" strokeWidth={2.4} />
          </>
        )}
      </Zoom>
    </>
  );
}

export const XI_5: LabModule<State> = {
  id: 'xi-5',
  grade: 'XI',
  n: 5,
  title: 'Измерение показателя преломления стекла',
  short: 'Преломление',
  goal: 'Измерить показатель преломления стекла по углам падения и преломления.',
  steps: [
    'Поставь стеклянную пластинку, транспортир и лазер.',
    'Включи лазер и задай угол падения $\\alpha$ от нормали.',
    'По транспортиру сними угол преломления $\\beta$.',
    'Повтори при двух других углах $\\alpha$.',
    'Посчитай $n = \\frac{\\sin\\alpha}{\\sin\\beta}$ для каждой строки.',
    'Сравни значения $n$.',
  ],
  equipment: [
    { title: 'Стеклянная пластинка', note: 'плоскопараллельная' },
    { title: 'Транспортир', note: 'от нормали' },
    { title: 'Лазер', note: 'узкий луч' },
  ],
  initial: { placed: [], alpha: 30, laser: false },
  Bench,
  notebook: {
    columns: [
      { key: 'alpha', label: '\\alpha', unit: '°', digits: 0, tol: 0.5 },
      { key: 'beta', label: '\\beta', unit: '°', digits: 1, tol: 1 },
    ],
    derived: [
      {
        key: 'n',
        label: 'n',
        unit: '',
        digits: 2,
        formula: 'n = \\frac{\\sin\\alpha}{\\sin\\beta}',
        calc: (v) => indexFrom(v.alpha, v.beta),
        rel: 0.05,
      },
    ],
    result: {
      key: 'nmean',
      label: '\\bar{n}',
      unit: '',
      digits: 2,
      calc: (rows) => (rows.length ? rows.reduce((s, r) => s + (r.n ?? 0), 0) / rows.length : null),
      truth: REFRACTION.n,
      rel: 0.06,
    },
    minRows: 3,
    conclusion: 'показатель преломления стекла не зависит от угла падения: n ≈ 1,5.',
  },
  slip: (page: Page) => {
    const rows = page.rows.map((r) => ({ ...r, values: { ...r.values } }));
    if (rows.length >= 2) {
      const v = rows[1].values;
      v.beta = v.alpha;
      v.n = Math.round((indexFrom(v.alpha, v.beta) ?? 0) * 100) / 100;
    }
    const result = rows.length ? Math.round((rows.reduce((s, r) => s + (r.values.n ?? 0), 0) / rows.length) * 100) / 100 : undefined;
    return { rows, result };
  },
};