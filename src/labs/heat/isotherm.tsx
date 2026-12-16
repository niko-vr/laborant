import { useEffect, useMemo, useRef, useState } from 'react';
import { useSpring } from '../../bench/useSpring';
import { buzz, clamp, quantize, useDrag } from '../../input/drag';
import { Handle } from '../../input/Handle';
import { Thermometer } from '../../instruments/Thermometer';
import { Controls, KitTray, LabStage, toggle } from '../kit';
import type { Page } from '../notebook';
import type { BenchProps, LabModule } from '../types';
import { near, useCreep } from './creep';
import { LoggedMark, SpeedMark, Wood } from './marks';

/** p·V = 5,0 кПа·л = 5000 кПа·мл. При 50 мл давление 100 кПа. */
export const ISOTHERM = {
  vMin: 20,
  vMax: 60,
  cKpaMl: 5000,
  tC: 20,
  tol: 2.5,
  productTol: 0.2,
};

export function pressureAt(vMl: number): number {
  return ISOTHERM.cKpaMl / vMl;
}

/** pV в кПа·л. */
export function product(pKpa: number, vMl: number): number {
  return (pKpa * vMl) / 1000;
}

export function checkPressure(typed: number, vMl: number): { ok: boolean; error?: string } {
  const right = pressureAt(vMl);
  if (!Number.isFinite(typed) || typed <= 0) return { ok: false, error: 'Запиши показание манометра числом, кПа.' };
  if (Math.abs(typed - right) > ISOTHERM.tol) return { ok: false, error: 'Стрелка манометра стоит на другом делении: посмотри на шкалу.' };
  return { ok: true };
}

export function productsAgree(values: number[]): boolean {
  if (values.length < 2) return false;
  return values.every((value) => Math.abs(value - 5) <= ISOTHERM.productTol);
}

const T_SPEC = { min: 0, max: 40, minor: 1, major: 10, mid: 5 };
const GAUGE = { min: 0, max: 300, minor: 10, major: 50 };
/** Поршень: 60 мл у верхнего края, 20 мл у нижнего. */
export const CYL_TOP = 132;
export const CYL_BOT = 448;
export const pistonY = (v: number) => CYL_BOT - ((v - 20) / 40) * (CYL_BOT - CYL_TOP);
export const yToV = (y: number) => 20 + ((CYL_BOT - y) / (CYL_BOT - CYL_TOP)) * 40;

type State = { placed: string[]; v: number };

const KIT = [
  { id: 'vessel', title: 'Сосуд с поршнем' },
  { id: 'gauge', title: 'Манометр' },
  { id: 'thermo', title: 'Термометр' },
];

function Gauge({ cx, cy, r, value }: { cx: number; cy: number; r: number; value: number }) {
  const ticks = useMemo(() => {
    const out: { v: number; major: boolean }[] = [];
    for (let v = GAUGE.min; v <= GAUGE.max; v += GAUGE.minor) out.push({ v, major: v % GAUGE.major === 0 });
    return out;
  }, []);
  const f = Math.max(0, Math.min(1, (value - GAUGE.min) / (GAUGE.max - GAUGE.min)));
  const ang = Math.PI * (1.15 - f * 1.3);
  const nx = cx + Math.cos(ang) * (r - 16);
  const ny = cy + Math.sin(ang) * (r - 16);
  return (
    <g pointerEvents="none">
      <circle cx={cx} cy={cy} r={r} fill="#F4F7F8" stroke="#5B6470" strokeWidth={2} />
      <circle cx={cx} cy={cy} r={r - 6} fill="#FBF8F2" stroke="#D5D0C6" />
      {ticks.map((t) => {
        const a = Math.PI * (1.15 - (t.v / GAUGE.max) * 1.3);
        const inner = r - (t.major ? 16 : 10);
        return (
          <g key={t.v}>
            <line x1={cx + Math.cos(a) * inner} y1={cy + Math.sin(a) * inner} x2={cx + Math.cos(a) * (r - 6)} y2={cy + Math.sin(a) * (r - 6)} stroke="#23211E" strokeWidth={t.major ? 1.6 : 1} />
            {t.major && (
              <text x={cx + Math.cos(a) * (r - 28)} y={cy + Math.sin(a) * (r - 28) + 3} fontSize={9} fontWeight={700} fill="#23211E" textAnchor="middle">
                {t.v}
              </text>
            )}
          </g>
        );
      })}
      <line x1={cx} y1={cy} x2={nx} y2={ny} stroke="#E5484D" strokeWidth={2.4} strokeLinecap="round" />
      <circle cx={cx} cy={cy} r={4} fill="#5B6470" />
      <text x={cx} y={cy - r + 14} fontSize={12} fontWeight={800} fill="#5B6470" textAnchor="middle">
        кПа
      </text>
    </g>
  );
}

function IsothermBench({ state, setState, log, readings, readOnly }: BenchProps<State>) {
  const svg = useRef<SVGSVGElement>(null);
  const has = (id: string) => state.placed.includes(id);
  const ready = has('vessel') && has('gauge') && has('thermo');
  const [aim, setAim] = useState(ISOTHERM.tC);
  const prev = useRef(state.v);
  const shownT = useCreep(aim);
  const pTrue = pressureAt(state.v);
  const needle = useSpring(pTrue, 0, 320);
  const moving = !near(shownT, ISOTHERM.tC, 0.3);
  const y = pistonY(state.v);

  useEffect(() => {
    if (prev.current === state.v) return;
    const d = prev.current - state.v;
    prev.current = state.v;
    setAim(clamp(ISOTHERM.tC + d * 0.35, 16, 26));
    const id = window.setTimeout(() => setAim(ISOTHERM.tC), 400);
    return () => window.clearTimeout(id);
  }, [state.v]);

  useEffect(() => {
    if (!ready) return;
    const trial = `V=${state.v}`;
    const id = window.setTimeout(() => {
      if (!near(shownT, ISOTHERM.tC, 0.3)) return;
      if (Math.abs(needle - pTrue) > 2) return;
      log({ key: 'V', value: state.v, trial });
      log({ key: 'p', value: pTrue, trial });
      log({ key: 'T', value: ISOTHERM.tC, trial });
    }, 800);
    return () => window.clearTimeout(id);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [state.v, shownT, needle, ready]);

  const vNow = useRef(state.v);
  vNow.current = state.v;
  const setV = (v: number) => {
    if (readOnly) return;
    const next = clamp(quantize(v, 5, 20), 20, 60);
    if (next === vNow.current) return;
    vNow.current = next;
    buzz(10);
    setState((s) => ({ ...s, v: next }));
  };

  const onPiston = useDrag(svg, {
    disabled: readOnly || !has('vessel'),
    move: (p) => setV(yToV(p.y)),
  });

  let coach: string | null = null;
  if (!ready) coach = 'Поставь сосуд, манометр, термометр';
  else if (moving) coach = 'Подожди возврата к 20 °C';
  else if (readings.filter((r) => r.key === 'p').length < 3) coach = 'Поставь другой объём';
  else coach = 'Проверь, что pV постоянно';

  const gasTop = y + 8;
  return (
    <>
      <LabStage ref={svg} viewBox="0 0 400 540" label="Сосуд с поршнем и манометр" coach={coach} readOnly={readOnly}>
        <Wood />
        <LoggedMark readings={readings} />
        <SpeedMark x={300} y={16} on={moving} />
        {has('vessel') && (
          <g pointerEvents="none">
            <rect x={36} y={CYL_BOT} width={120} height={14} rx={4} fill="#5B6470" />
            <rect x={48} y={118} width={96} height={CYL_BOT - 112} rx={8} fill="#F4F7F8" stroke="#7D8590" strokeWidth={2} />
            <rect x={56} y={gasTop} width={80} height={Math.max(0, CYL_BOT - gasTop)} fill="#D5E6F5" opacity={0.85} />
            <text x={96} y={112} textAnchor="middle" fontSize={12} fontWeight={800} fill="#6B655C">
              мл
            </text>
            {[20, 30, 40, 50, 60].map((v) => (
              <g key={v}>
                <line x1={128} x2={140} y1={pistonY(v) + 7} y2={pistonY(v) + 7} stroke="#23211E" strokeWidth={1.4} />
                <text x={144} y={pistonY(v) + 11} fontSize={11} fontWeight={700} fill="#23211E">
                  {v}
                </text>
              </g>
            ))}
          </g>
        )}
        {has('vessel') && (
          <Handle x={96} y={y + 7} label="Поршень, объём газа" value={state.v} min={20} max={60} step={5} onChange={setV} onPointerDown={onPiston} hit={26} disabled={readOnly}>
            <rect x={44} y={y} width={104} height={14} rx={3} fill="#FF5B3A" />
          </Handle>
        )}
        {has('gauge') && <Gauge cx={292} cy={250} r={86} value={needle} />}
        {has('thermo') && <Thermometer x={292} y={360} height={120} spec={T_SPEC} value={shownT} size={0.72} />}
      </LabStage>
      <KitTray items={KIT} placed={state.placed} readOnly={readOnly} onToggle={(id) => setState((s) => ({ ...s, placed: toggle(s.placed, id) }))}>
        <Controls>
          {[30, 40, 50, 60].map((v) => (
            <button key={v} className="btn small" disabled={readOnly || !has('vessel') || state.v === v} onClick={() => setV(v)}>
              {v} мл
            </button>
          ))}
        </Controls>
      </KitTray>
    </>
  );
}

const pV = (v: Record<string, number>) => (v.p * v.V) / 1000;

export const X_1: LabModule<State> = {
  id: 'x-1',
  grade: 'X',
  n: 1,
  title: 'Изучение изотермического процесса',
  short: 'Изотерма',
  goal: 'Проверить, что при постоянной температуре произведение давления газа на его объём не меняется.',
  steps: [
    'Поставь сосуд с поршнем, манометр и термометр.',
    'Поставь поршень на первый объём. Если столбик термометра сдвинулся — подожди 20 °C.',
    'Запиши объём и давление. Повтори ещё для двух объёмов.',
    'Посчитай $pV$ в кПа·л и убедись, что оно одно и то же.',
  ],
  equipment: [
    { title: 'Сосуд с поршнем', note: '20…60 мл' },
    { title: 'Манометр', note: '0…300 кПа, цена деления 10 кПа' },
    { title: 'Термометр', note: 'температура опыта 20 °C' },
  ],
  initial: { placed: [], v: 50 },
  Bench: IsothermBench,
  notebook: {
    columns: [
      { key: 'V', label: 'V', unit: 'мл', digits: 0, tol: 2.5 },
      { key: 'p', label: 'p', unit: 'кПа', digits: 0, tol: 5 },
      { key: 'T', label: 't', unit: '°C', digits: 0, tol: 0.5 },
    ],
    derived: [{ key: 'pV', label: 'pV', unit: 'кПа·л', digits: 2, formula: 'pV = p\\cdot V/1000', calc: pV, rel: 0.03 }],
    result: {
      key: 'pV',
      label: '\\overline{pV}',
      unit: 'кПа·л',
      digits: 2,
      formula: '\\overline{pV} = (pV_1+pV_2+pV_3)/3',
      calc: (rows) => (rows.length ? rows.reduce((s, r) => s + (r.pV ?? 0), 0) / rows.length : null),
      truth: 5,
      rel: 0.05,
    },
    minRows: 3,
    conclusion: 'при 20 °C произведение pV остаётся около 5,0 кПа·л. Процесс изотермический.',
  },
  slip: (page: Page) => {
    if (page.rows.length < 2) return page;
    const rows = page.rows.map((r) => ({ ...r, values: { ...r.values } }));
    const last = rows[rows.length - 1].values;
    const prev = rows[rows.length - 2].values;
    last.p = prev.p;
    last.pV = Math.round((last.p * last.V) / 10) / 100;
    const result = Math.round((rows.reduce((s, r) => s + r.values.pV, 0) / rows.length) * 100) / 100;
    return { rows, result };
  },
};
