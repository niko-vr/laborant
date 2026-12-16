import { useEffect, useRef, useState } from 'react';
import { buzz, snap, useDrag, type Pt } from '../../input/drag';
import { Thermometer } from '../../instruments/Thermometer';
import { Sheet } from '../../ui/Sheet';
import { Controls, KitTray, LabStage, toggle } from '../kit';
import type { Page } from '../notebook';
import type { BenchProps, LabModule } from '../types';
import { near, useCreep } from './creep';
import { LoggedMark, SpeedMark, Wood } from './marks';

export const HUMIDITY = { tDry: 22, tWet: 16, tableFrom: 18, tableTo: 24 };

/** Давление насыщенного пара, кПа: формула Магнуса. */
export function saturation(tC: number): number {
  return 0.6112 * Math.exp((17.62 * tC) / (243.12 + tC));
}

/** Относительная влажность по двум термометрам, %. */
export function relativeHumidity(tDry: number, tWet: number): number {
  if (tWet >= tDry) return 100;
  return (saturation(tWet) / saturation(tDry)) * 100;
}

/** Абсолютная влажность, г/м³. */
export function absoluteHumidity(tDry: number, rhPercent: number): number {
  const tK = tDry + 273.15;
  const e = (rhPercent / 100) * saturation(tDry) * 1000;
  return (e / (461.5 * tK)) * 1000;
}

/** Строка психрометрической таблицы: столбец — разность температур. */
export function psychrometerTable(tDry: number, maxDiff = 6): number[] {
  const row: number[] = [];
  for (let diff = 0; diff <= maxDiff; diff += 1) row.push(Math.round(relativeHumidity(tDry, tDry - diff)));
  return row;
}

export function tablePhi(tDry: number, tWet: number): number {
  const diff = Math.max(0, Math.round(tDry - tWet));
  const row = psychrometerTable(Math.round(tDry), diff);
  return row[diff] ?? row[row.length - 1];
}

export function checkHumidity(typed: number, tDry: number, tWet: number): { ok: boolean; error?: string } {
  const right = relativeHumidity(tDry, tWet);
  if (!Number.isFinite(typed)) return { ok: false, error: 'Найдите влажность по таблице и запишите число.' };
  if (Math.abs(typed - right) > 2) {
    return { ok: false, error: `В таблице для ${tDry} °C и разности ${tDry - tWet} °C стоит другое число процентов.` };
  }
  return { ok: true };
}

const T_SPEC = { min: 0, max: 40, minor: 1, major: 5 };
const DIFFS = [0, 1, 2, 3, 4, 5, 6];
const TEMPS = [18, 19, 20, 21, 22, 23, 24];
const CUP = { x: 340, y: 450 };
const WET_BULB = { x: 250, y: 398 };

type State = { placed: string[]; wet: boolean };

const KIT = [
  { id: 'psycho', title: 'Психрометр' },
  { id: 'cup', title: 'Стакан воды' },
  { id: 'card', title: 'Таблица' },
];

function HumidityBench({ state, setState, log, readings, readOnly }: BenchProps<State>) {
  const svg = useRef<SVGSVGElement>(null);
  const has = (id: string) => state.placed.includes(id);
  const [drag, setDrag] = useState<Pt | null>(null);
  const [open, setOpen] = useState(false);
  const dry = useCreep(HUMIDITY.tDry);
  const wetTarget = state.wet ? HUMIDITY.tWet : HUMIDITY.tDry;
  const wet = useCreep(wetTarget);
  const moving = state.wet && !near(wet, HUMIDITY.tWet, 0.25);
  const ready = has('psycho');

  useEffect(() => {
    if (!ready || !state.wet || moving) return;
    const id = window.setTimeout(() => {
      if (!near(wet, HUMIDITY.tWet, 0.25)) return;
      log({ key: 'td', value: HUMIDITY.tDry });
      log({ key: 'tw', value: HUMIDITY.tWet });
    }, 700);
    return () => window.clearTimeout(id);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [ready, state.wet, wet, moving]);

  const soak = () => {
    if (readOnly || !has('cup') || !ready) return;
    setState((s) => ({ ...s, wet: true }));
    buzz(10);
  };

  const onCup = useDrag(svg, {
    disabled: readOnly || !has('cup') || state.wet,
    move: (p) => setDrag(p),
    end: (p) => {
      if (snap(p, [WET_BULB], 70)) soak();
      setDrag(null);
    },
  });

  let coach: string | null = null;
  if (!ready) coach = 'Поставь психрометр';
  else if (!has('cup')) coach = 'Возьми стакан с водой';
  else if (!state.wet) coach = 'Смочи ткань правого термометра';
  else if (moving) coach = 'Столбик ползёт вниз';
  else if (!has('card')) coach = 'Открой таблицу на столе';
  else coach = 'Строка 22 °C, столбец 6 °C';

  const cupAt = drag ?? CUP;

  return (
    <>
      <LabStage ref={svg} viewBox="0 0 400 540" label="Психрометр: сухой и смоченный термометры" coach={coach} readOnly={readOnly}>
        <Wood />
        <LoggedMark readings={readings} />
        <SpeedMark x={8} y={14} on={moving} />
        {has('psycho') && (
          <g pointerEvents="none">
            <rect x={70} y={78} width={250} height={16} rx={4} fill="#5B6470" />
            <rect x={96} y={78} width={8} height={40} fill="#7D8590" />
            <rect x={246} y={78} width={8} height={40} fill="#7D8590" />
            <Thermometer x={100} y={140} height={250} spec={T_SPEC} value={dry} />
            <Thermometer x={250} y={140} height={250} spec={T_SPEC} value={wet} />
            <ellipse cx={250} cy={398} rx={20} ry={16} fill={state.wet ? '#6FA8D0' : '#E6D3BF'} stroke="#8A8175" strokeWidth={1.4} />
            {state.wet && <ellipse cx={264} cy={410} rx={4} ry={6} fill="#7EB6DE" />}
            <text x={100} y={440} textAnchor="middle" fontSize={12} fontWeight={800} fill="#6B655C">
              сухой
            </text>
            <text x={250} y={440} textAnchor="middle" fontSize={12} fontWeight={800} fill="#6B655C">
              смоченный
            </text>
          </g>
        )}
        {has('card') && (
          <g onClick={() => setOpen(true)} style={{ cursor: 'pointer' }}>
            <rect x={292} y={120} width={96} height={72} rx={10} fill="#FBF6EC" stroke="#CDB892" strokeWidth={1.6} />
            <text x={340} y={150} textAnchor="middle" fontSize={13} fontWeight={800} fill="#23211E">
              Таблица
            </text>
            <text x={340} y={170} textAnchor="middle" fontSize={12} fill="#6B655C">
              φ, %
            </text>
          </g>
        )}
        {has('cup') && (
          <g onPointerDown={onCup} style={{ cursor: state.wet ? 'default' : 'grab', touchAction: 'none' }}>
            <rect x={cupAt.x - 28} y={cupAt.y - 36} width={56} height={64} rx={6} fill="transparent" />
            <path d={`M${cupAt.x - 22} ${cupAt.y - 28} h44 l-4 40 h-36 z`} fill="#F7FBFD" stroke="#7D8590" strokeWidth={2} />
            <path d={`M${cupAt.x - 18} ${cupAt.y - 8} h36 l-3 18 h-30 z`} fill="#9CC8F2" />
          </g>
        )}
      </LabStage>
      <KitTray
        items={KIT}
        placed={state.placed}
        readOnly={readOnly}
        onToggle={(id) => setState((s) => ({ ...s, placed: toggle(s.placed, id), wet: id === 'cup' || id === 'psycho' ? false : s.wet }))}
      >
        <Controls>
          <button className="btn small" disabled={readOnly || !has('cup') || !ready || state.wet} onClick={soak}>
            Смочить ткань
          </button>
          <button className="btn small ghost" disabled={!has('card') && !open} onClick={() => setOpen(true)}>
            Открыть таблицу
          </button>
        </Controls>
      </KitTray>
      {open && (
        <Sheet open onClose={() => setOpen(false)}>
          <h3>Психрометрическая таблица</h3>
          <p className="sub">Влажность φ, %. Строка — сухой термометр, столбец — на сколько градусов он теплее смоченного.</p>
          <div style={{ overflowX: 'auto' }}>
            <table style={{ borderCollapse: 'collapse', width: '100%', fontSize: 13, textAlign: 'center' }}>
              <thead>
                <tr>
                  <th style={{ padding: 4, borderBottom: '1px solid #CDB892' }}>t, °C</th>
                  {DIFFS.map((d) => (
                    <th key={d} style={{ padding: 4, borderBottom: '1px solid #CDB892' }}>
                      {d}
                    </th>
                  ))}
                  <th style={{ padding: 4, borderBottom: '1px solid #CDB892' }}>ρн</th>
                </tr>
              </thead>
              <tbody>
                {TEMPS.map((t) => {
                  const row = psychrometerTable(t, 6);
                  return (
                    <tr key={t}>
                      <td style={{ padding: 4, fontWeight: 800 }}>{t}</td>
                      {row.map((phi, i) => (
                        <td key={i} style={{ padding: 4 }}>
                          {phi}
                        </td>
                      ))}
                      <td style={{ padding: 4 }}>{absoluteHumidity(t, 100).toFixed(1)}</td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
          <p className="sub" style={{ marginTop: 8 }}>
            ρн — плотность насыщенного пара, г/м³. Абсолютная влажность ρ = φ·ρн / 100.
          </p>
          <button className="btn block" onClick={() => setOpen(false)}>
            Закрыть
          </button>
        </Sheet>
      )}
    </>
  );
}

const rhoOf = (v: Record<string, number>) => absoluteHumidity(v.td, v.phi);

export const X_3: LabModule<State> = {
  id: 'x-3',
  grade: 'X',
  n: 3,
  title: 'Измерение относительной и абсолютной влажности воздуха',
  short: 'Влажность',
  goal: 'Измерить относительную и абсолютную влажность воздуха психрометром.',
  steps: [
    'Поставь психрометр и стакан с водой.',
    'Смочи ткань на правом термометре и дождись, пока столбик остановится.',
    'Запиши сухой и смоченный термометры.',
    'Открой таблицу: строка — сухой, столбец — разность. Это φ.',
    'Абсолютная влажность $ρ = φ \\cdot ρ_н / 100$. $ρ_н$ — в последнем столбце таблицы.',
  ],
  equipment: [
    { title: 'Психрометр', note: 'сухой и смоченный термометры' },
    { title: 'Стакан с водой' },
    { title: 'Психрометрическая таблица' },
  ],
  initial: { placed: [], wet: false },
  Bench: HumidityBench,
  notebook: {
    columns: [
      { key: 'td', label: 't_с', unit: '°C', digits: 0, tol: 0.5 },
      { key: 'tw', label: 't_м', unit: '°C', digits: 0, tol: 0.5 },
    ],
    derived: [
      {
        key: 'phi',
        label: '\\varphi',
        unit: '\\%',
        digits: 0,
        formula: '\\varphi \\text{ — по таблице}',
        calc: (v) => tablePhi(v.td, v.tw),
        rel: 0.03,
      },
    ],
    result: {
      key: 'rho',
      label: '\\rho',
      unit: 'г/м^3',
      digits: 1,
      formula: '\\rho = \\varphi \\cdot \\rho_н / 100',
      calc: (rows) => (rows.length ? rhoOf(rows[rows.length - 1]) : null),
      truth: absoluteHumidity(HUMIDITY.tDry, relativeHumidity(HUMIDITY.tDry, HUMIDITY.tWet)),
      rel: 0.08,
    },
    minRows: 1,
    conclusion: 'воздух не насыщен: относительная влажность около 69 %, абсолютная — около 13 г/м³.',
  },
  slip: (page: Page) => {
    if (!page.rows.length) return page;
    const rows = page.rows.map((r) => ({ ...r, values: { ...r.values } }));
    const v = rows[0].values;
    v.tw = v.td;
    v.phi = 100;
    const rho = Math.round(absoluteHumidity(v.td, 100) * 10) / 10;
    return { rows, result: rho };
  },
};
