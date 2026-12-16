import { useEffect, useRef, useState } from 'react';
import { buzz, clamp, quantize, useDrag } from '../../input/drag';
import { Handle } from '../../input/Handle';
import { along, LinearTicks } from '../../instruments/scale';
import { Thermometer } from '../../instruments/Thermometer';
import { Zoom } from '../../instruments/Zoom';
import { Controls, KitTray, LabStage, toggle } from '../kit';
import type { Page } from '../notebook';
import type { BenchProps, LabModule } from '../types';
import { near, useCreep } from './creep';
import { LoggedMark, SpeedMark, Wood } from './marks';

export const ISOBAR = {
  tMin: 20,
  tMax: 80,
  v0: 20,
  t0C: 20,
  tol: 0.1,
  ratioTol: 0.0015,
};

export function volumeAt(tC: number): number {
  return (ISOBAR.v0 * (tC + 273)) / (ISOBAR.t0C + 273);
}

/** V/T в мл/К. */
export function ratio(vMl: number, tC: number): number {
  return vMl / (tC + 273);
}

export function checkVolume(typed: number, tC: number): { ok: boolean; error?: string } {
  const right = volumeAt(tC);
  if (!Number.isFinite(typed) || typed <= 0) return { ok: false, error: 'Запиши объём газа числом, мл.' };
  if (Math.abs(typed - right) > ISOBAR.tol) return { ok: false, error: 'Шкала стоит на другом делении: посмотри на объём газа.' };
  return { ok: true };
}

export function ratiosAgree(values: number[]): boolean {
  if (values.length < 2) return false;
  const mean = values.reduce((sum, value) => sum + value, 0) / values.length;
  return values.every((value) => Math.abs(value - mean) <= ISOBAR.ratioTol);
}

const T_SPEC = { min: 0, max: 100, minor: 1, major: 10, mid: 5 };
const V_SPEC = { min: 18, max: 26, minor: 0.2, major: 2, mid: 1 };
const SETS = [20, 40, 60, 80];

/** Ручка нагрева: 20 °C внизу, 80 °C вверху. */
export const KNOB_X = 348;
export const knobY = (t: number) => 420 - ((t - 20) / 60) * 250;
export const yToT = (y: number) => 20 + ((420 - y) / 250) * 60;

type State = { placed: string[]; setT: number };

const KIT = [
  { id: 'tube', title: 'Пробирка' },
  { id: 'thermo', title: 'Термометр' },
  { id: 'bath', title: 'Вода и нагреватель' },
];

function IsobarBench({ state, setState, log, readings, readOnly }: BenchProps<State>) {
  const svg = useRef<SVGSVGElement>(null);
  const has = (id: string) => state.placed.includes(id);
  const ready = has('tube') && has('thermo') && has('bath');
  const [zoom, setZoom] = useState(false);
  const shown = useCreep(ready ? state.setT : ISOBAR.t0C);
  const moving = ready && !near(shown, state.setT, 0.25);
  const vol = volumeAt(shown);
  const tubeTop = 168;
  const tubeH = 250;
  const level = tubeTop + tubeH - along(V_SPEC, Math.max(18, Math.min(26, vol)), tubeH);

  useEffect(() => {
    if (!ready || moving) return;
    const trial = `t=${state.setT}`;
    const id = window.setTimeout(() => {
      if (!near(shown, state.setT, 0.25)) return;
      log({ key: 't', value: state.setT, trial });
      log({ key: 'V', value: volumeAt(state.setT), trial });
    }, 700);
    return () => window.clearTimeout(id);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [state.setT, shown, moving, ready]);

  const tNow = useRef(state.setT);
  tNow.current = state.setT;
  const setT = (t: number) => {
    if (readOnly) return;
    const next = clamp(quantize(t, 20, 20), 20, 80);
    if (next === tNow.current) return;
    tNow.current = next;
    buzz(10);
    setState((s) => ({ ...s, setT: next }));
  };

  const onKnob = useDrag(svg, {
    disabled: readOnly || !has('bath'),
    move: (p) => setT(yToT(p.y)),
  });

  const n = readings.filter((r) => r.key === 'V').length;
  let coach: string | null = null;
  if (!ready) coach = 'Поставь пробирку и нагреватель';
  else if (moving) coach = 'Вода греется, столбик ползёт';
  else if (n < 3) coach = 'Нагрей до другой температуры';
  else coach = 'Проверь, что V/T постоянно';

  const heat = Math.max(0, Math.min(1, (shown - 20) / 60));
  const bath = `rgb(${Math.round(210 + heat * 30)}, ${Math.round(214 - heat * 50)}, ${Math.round(224 - heat * 70)})`;

  return (
    <>
      <LabStage ref={svg} viewBox="0 0 400 540" label="Пробирка с газом в сосуде с водой" coach={coach} readOnly={readOnly}>
        <Wood />
        <LoggedMark readings={readings} />
        <SpeedMark x={8} y={14} on={moving} />
        {has('bath') && (
          <g pointerEvents="none">
            <rect x={28} y={470} width={200} height={14} rx={4} fill="#5B6470" />
            <rect x={40} y={150} width={176} height={326} rx={12} fill={bath} stroke="#7D8590" strokeWidth={2} />
            {state.setT > shown + 0.4 && <ellipse cx={70} cy={486} rx={16} ry={8} fill="#FF5B3A" />}
          </g>
        )}
        {has('tube') && (
          <g onClick={() => !readOnly && setZoom(true)} style={{ cursor: 'zoom-in' }}>
            <rect x={78} y={tubeTop - 16} width={36} height={tubeH + 28} rx={8} fill="#F7FBFD" stroke="#7D8590" strokeWidth={2} />
            <rect x={82} y={level} width={28} height={tubeTop + tubeH - level} fill="#C5D8EA" />
            <rect x={80} y={level - 5} width={32} height={8} rx={2} fill="#5B6470" />
            <LinearTicks spec={V_SPEC} x0={116} y0={tubeTop} length={tubeH} vertical reverse size={0.62} />
          </g>
        )}
        {has('thermo') && <Thermometer x={176} y={186} height={200} spec={T_SPEC} value={shown} size={0.7} />}
        {has('bath') && (
          <g pointerEvents="none">
            <rect x={KNOB_X - 18} y={150} width={36} height={290} rx={16} fill="#F4F1EA" stroke="#CDB892" strokeWidth={1.5} />
            <text x={KNOB_X} y={142} textAnchor="middle" fontSize={11} fontWeight={800} fill="#6B655C">
              нагрев
            </text>
          </g>
        )}
        {has('bath') && (
          <Handle x={KNOB_X} y={knobY(state.setT)} label="Нагрев воды" value={state.setT} min={20} max={80} step={20} onChange={setT} onPointerDown={onKnob} hit={24} disabled={readOnly}>
            <circle cx={KNOB_X} cy={knobY(state.setT)} r={16} fill="#FF5B3A" />
          </Handle>
        )}
      </LabStage>
      <KitTray items={KIT} placed={state.placed} readOnly={readOnly} onToggle={(id) => setState((s) => ({ ...s, placed: toggle(s.placed, id), setT: 20 }))}>
        <Controls>
          {SETS.map((t) => (
            <button key={t} className="btn small" disabled={readOnly || !has('bath') || state.setT === t} onClick={() => setT(t)}>
              {t} °C
            </button>
          ))}
        </Controls>
      </KitTray>
      <Zoom open={zoom} title="Объём газа" viewBox={`70 ${level - 40} 120 90`} onClose={() => setZoom(false)}>
        <rect x={60} y={level - 50} width={150} height={110} fill="#F6EEDC" />
        <rect x={78} y={tubeTop - 16} width={36} height={tubeH + 28} rx={8} fill="#F7FBFD" stroke="#7D8590" strokeWidth={2} />
        <rect x={82} y={level} width={28} height={tubeTop + tubeH - level} fill="#C5D8EA" />
        <rect x={80} y={level - 5} width={32} height={8} rx={2} fill="#5B6470" />
        <LinearTicks spec={V_SPEC} x0={116} y0={tubeTop} length={tubeH} vertical reverse size={0.85} />
      </Zoom>
    </>
  );
}

const ratioOf = (v: Record<string, number>) => (v.t > -200 ? v.V / (v.t + 273) : null);

export const X_2: LabModule<State> = {
  id: 'x-2',
  grade: 'X',
  n: 2,
  title: 'Изучение изобарного процесса',
  short: 'Изобара',
  goal: 'Проверить, что при постоянном давлении отношение объёма газа к его абсолютной температуре не меняется.',
  steps: [
    'Поставь пробирку с газом, термометр и сосуд с нагревателем.',
    'Запиши объём при 20 °C.',
    'Нагрей воду до двух других температур. Столбик и поршень ползут вместе — сними отсчёт, когда остановятся.',
    'Посчитай $V/T$ в мл/К. Температура в знаменателе — в кельвинах.',
  ],
  equipment: [
    { title: 'Пробирка с поршнем', note: 'газ при атмосферном давлении' },
    { title: 'Термометр', note: '0…100 °C' },
    { title: 'Сосуд с водой и нагреватель' },
  ],
  initial: { placed: [], setT: 20 },
  Bench: IsobarBench,
  notebook: {
    columns: [
      { key: 't', label: 't', unit: '°C', digits: 0, tol: 0.5 },
      { key: 'V', label: 'V', unit: 'мл', digits: 1, tol: 0.1 },
    ],
    derived: [{ key: 'r', label: 'V/T', unit: 'мл/К', digits: 4, formula: 'V/T = V/(t+273)', calc: ratioOf, rel: 0.02 }],
    result: {
      key: 'r',
      label: '\\overline{V/T}',
      unit: 'мл/К',
      digits: 4,
      formula: '\\overline{V/T}',
      calc: (rows) => (rows.length ? rows.reduce((s, r) => s + (r.r ?? 0), 0) / rows.length : null),
      truth: ISOBAR.v0 / (ISOBAR.t0C + 273),
      rel: 0.03,
    },
    minRows: 3,
    maxRows: 4,
    conclusion: 'отношение V/T около 0,068 мл/К при всех температурах. Давление не менялось — процесс изобарный.',
  },
  slip: (page: Page) => {
    if (!page.rows.length) return page;
    const rows = page.rows.map((r) => ({ ...r, values: { ...r.values } }));
    const last = rows[rows.length - 1].values;
    last.r = Math.round((last.V / last.t) * 10000) / 10000;
    const result = Math.round((rows.reduce((s, r) => s + r.values.r, 0) / rows.length) * 10000) / 10000;
    return { rows, result };
  },
};
