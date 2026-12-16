import { useEffect, useRef, useState } from 'react';
import { buzz, snap, useDrag, type Pt } from '../../input/drag';
import { along, LinearTicks } from '../../instruments/scale';
import { Cylinder } from '../../instruments/Cylinder';
import { Thermometer } from '../../instruments/Thermometer';
import { Sheet } from '../../ui/Sheet';
import { Zoom } from '../../instruments/Zoom';
import { Controls, KitTray, LabStage, toggle } from '../kit';
import type { Page } from '../notebook';
import type { BenchProps, LabModule } from '../types';
import { near, useCreep } from './creep';
import {
  BOIL_T,
  COLD_T,
  CYLINDER_C,
  CYLINDER_MASS,
  SUBSTANCES,
  WATER_ML,
  calorimeterTemperature,
  finalTemperature,
  specificHeat,
} from './heatPhysics';
import { LoggedMark, SpeedMark, Wood } from './marks';

const T_SPEC = { min: 0, max: 100, minor: 1, major: 10, mid: 5 };
const CYL_SPEC = { min: 0, max: 150, minor: 5, major: 50, mid: 25 };
const MASS_SPEC = { min: 0, max: 100, minor: 5, major: 20, mid: 10 };

const PAN = { x: 78, y: 108 };
const BOIL = { x: 300, y: 268 };
const CAL_IN = { x: 68, y: 372 };
const MOUTH = { x: 100, y: 230 };
const CYL_HOME = { x: 168, y: 250 };
const THERMO_CAL = { x: 118, y: 236, h: 168 };
const THERMO_BOIL = { x: 332, y: 168, h: 150 };

type Water = 'none' | 'cyl' | 'cal';
type Metal = 'table' | 'scale' | 'boil' | 'cal';
type Probe = 'cal' | 'boil';
type State = { placed: string[]; water: Water; metal: Metal; probe: Probe; stirred: boolean };

const KIT = [
  { id: 'cal', title: 'Калориметр' },
  { id: 'cyl', title: 'Мензурка' },
  { id: 'thermo', title: 'Термометр' },
  { id: 'metal', title: 'Цилиндр' },
  { id: 'scale', title: 'Весы' },
  { id: 'boil', title: 'Кипяток' },
];

const FINAL = finalTemperature(CYLINDER_MASS, 0.1, COLD_T, CYLINDER_C, BOIL_T);
const RAW = calorimeterTemperature({ mw: WATER_ML, tw: COLD_T, heated: 1, transferred: 1, stirred: 0 });

function MetalBody({ x, y, temp }: { x: number; y: number; temp: number }) {
  const hot = Math.max(0, Math.min(1, (temp - 20) / 80));
  const fill = `rgb(${Math.round(197 + hot * 30)}, ${Math.round(206 - hot * 40)}, ${Math.round(214 - hot * 70)})`;
  return (
    <g pointerEvents="none">
      <line x1={x} x2={x} y1={y - 26} y2={y} stroke="#7D8590" strokeWidth={1.6} />
      <rect x={x - 15} y={y} width={30} height={46} rx={6} fill={fill} stroke="#5B6470" strokeWidth={1.5} />
    </g>
  );
}

function CapacityBench({ state, setState, log, readings, readOnly }: BenchProps<State>) {
  const svg = useRef<SVGSVGElement>(null);
  const has = (id: string) => state.placed.includes(id);
  const [drag, setDrag] = useState<(Pt & { what: 'metal' | 'cyl' | 'thermo' }) | null>(null);
  const [zoom, setZoom] = useState(false);
  const [table, setTable] = useState(false);

  const inBoil = state.metal === 'boil';
  const inCal = state.metal === 'cal';
  const metalTarget = inBoil ? BOIL_T : inCal ? (state.stirred ? FINAL : BOIL_T) : COLD_T;
  const metalT = useCreep(metalTarget);
  const waterTarget = !inCal ? COLD_T : state.stirred ? FINAL : RAW;
  const thermoTarget = state.probe === 'boil' ? BOIL_T : state.water === 'cal' ? waterTarget : COLD_T;
  const shown = useCreep(thermoTarget);
  const moving = !near(shown, thermoTarget, 0.35) || (inBoil && !near(metalT, BOIL_T, 0.8));
  const metalHot = inBoil && near(metalT, BOIL_T, 0.8);

  const thermo = state.probe === 'boil' ? THERMO_BOIL : THERMO_CAL;
  const metalHome =
    state.metal === 'scale' ? PAN : state.metal === 'boil' ? BOIL : state.metal === 'cal' ? CAL_IN : { x: 210, y: 470 };
  const metalAt = drag?.what === 'metal' ? drag : metalHome;
  const cylAt = drag?.what === 'cyl' ? { x: drag.x - 26, y: drag.y - 100 } : CYL_HOME;
  const thermoAt = drag?.what === 'thermo' ? { x: drag.x, y: drag.y - 70, h: thermo.h } : thermo;

  useEffect(() => {
    if (!has('scale') || !has('metal') || state.metal !== 'scale') return;
    const id = window.setTimeout(() => log({ key: 'm', value: CYLINDER_MASS * 1000 }), 500);
    return () => window.clearTimeout(id);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [state.metal, state.placed.length]);

  useEffect(() => {
    if (!has('cyl') || state.water === 'none') return;
    const id = window.setTimeout(() => log({ key: 'mw', value: WATER_ML }), 450);
    return () => window.clearTimeout(id);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [state.water, state.placed.length]);

  useEffect(() => {
    if (!has('thermo')) return;
    const id = window.setTimeout(() => {
      if (!near(shown, thermoTarget, 0.35)) return;
      if (state.probe === 'cal' && state.water === 'cal' && !inCal) log({ key: 'tw', value: COLD_T });
      if (state.probe === 'boil' && near(metalT, BOIL_T, 1)) log({ key: 'th', value: BOIL_T });
      if (state.probe === 'cal' && inCal && state.stirred) log({ key: 't', value: FINAL });
    }, 700);
    return () => window.clearTimeout(id);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [shown, thermoTarget, metalT, state.probe, state.water, state.metal, state.stirred, state.placed.length]);

  const patch = (p: Partial<State>) => {
    if (readOnly) return;
    setState((s) => ({ ...s, ...p }));
    buzz(10);
  };

  const onMetal = useDrag(svg, {
    disabled: readOnly || !has('metal'),
    move: (p) => setDrag({ ...p, what: 'metal' }),
    end: (p) => {
      if (state.metal === 'table' && has('scale') && snap(p, [PAN], 60)) patch({ metal: 'scale' });
      else if (state.metal === 'scale' && has('boil') && snap(p, [BOIL], 64)) patch({ metal: 'boil' });
      else if (metalHot && has('cal') && state.water === 'cal' && snap(p, [CAL_IN], 70)) patch({ metal: 'cal', probe: 'cal' });
      setDrag(null);
    },
  });
  const onCyl = useDrag(svg, {
    disabled: readOnly || !has('cyl'),
    move: (p) => setDrag({ ...p, what: 'cyl' }),
    end: (p) => {
      if (state.water === 'cyl' && has('cal') && snap(p, [MOUTH], 70)) patch({ water: 'cal' });
      setDrag(null);
    },
  });
  const onThermo = useDrag(svg, {
    disabled: readOnly || !has('thermo'),
    move: (p) => setDrag({ ...p, what: 'thermo' }),
    end: (p) => {
      if (has('boil') && snap(p, [{ x: THERMO_BOIL.x, y: THERMO_BOIL.y + 50 }], 70)) patch({ probe: 'boil' });
      else if (snap(p, [{ x: THERMO_CAL.x, y: THERMO_CAL.y + 60 }], 80)) patch({ probe: 'cal' });
      setDrag(null);
    },
    tap: () => setZoom(true),
  });

  const logged = (k: string) => readings.some((r) => r.key === k);
  let coach: string | null = null;
  if (!has('cal') || !has('thermo') || !has('metal') || !has('scale') || !has('cyl') || !has('boil')) coach = 'Собери приборы из комплекта';
  else if (state.metal === 'table') coach = 'Положи цилиндр на весы';
  else if (state.water === 'none') coach = 'Набери воду в мензурку';
  else if (state.water === 'cyl') coach = 'Перелей воду в калориметр';
  else if (!logged('tw')) coach = 'Запиши температуру воды';
  else if (state.metal === 'scale') coach = 'Опусти цилиндр в кипяток';
  else if (inBoil && !metalHot) coach = 'Цилиндр прогревается';
  else if (state.probe !== 'boil' && !logged('th')) coach = 'Термометр — в кипяток';
  else if (!logged('th')) coach = moving ? 'Столбик ползёт к кипению' : 'Запиши температуру кипятка';
  else if (inBoil) coach = 'Перенеси цилиндр в воду';
  else if (!state.stirred) coach = 'Перемешай воду';
  else if (moving || !near(shown, FINAL, 0.35)) coach = 'Подожди равновесия';
  else coach = 'Сними конечную температуру';

  const pointerX = 24 + along(MASS_SPEC, state.metal === 'scale' && drag?.what !== 'metal' ? 50 : 0, 150);

  return (
    <>
      <LabStage ref={svg} viewBox="0 0 400 540" label="Калориметр, весы, цилиндр и кипяток" coach={coach} readOnly={readOnly}>
        <Wood />
        <LoggedMark readings={readings} />
        <SpeedMark x={8} y={14} on={moving} />
        <g data-hot={metalHot ? '1' : '0'} />
        {has('scale') && (
          <g pointerEvents="none">
            <rect x={16} y={88} width={176} height={64} rx={10} fill="#F4F7F8" stroke="#5B6470" strokeWidth={1.5} />
            <LinearTicks spec={MASS_SPEC} x0={24} y0={96} length={150} size={0.58} />
            <path d={`M${pointerX} 122 l-5 9 h10 z`} fill="#E5484D" />
            <text x={168} y={146} fontSize={10} fontWeight={800} fill="#5B6470" textAnchor="end">
              г
            </text>
          </g>
        )}
        {has('cal') && (
          <g pointerEvents="none">
            <rect x={24} y={470} width={150} height={12} rx={4} fill="#5B6470" />
            <rect x={32} y={214} width={134} height={262} rx={10} fill="#F3EFE6" stroke="#8A8175" strokeWidth={2} />
            <rect x={48} y={240} width={102} height={214} rx={6} fill="#FBF8F2" stroke="#D5CBBC" />
            {state.water === 'cal' && <rect x={52} y={360} width={94} height={90} fill="#9CC8F2" opacity={0.88} />}
          </g>
        )}
        {has('boil') && (
          <g pointerEvents="none">
            <rect x={268} y={430} width={116} height={12} rx={4} fill="#5B6470" />
            <rect x={276} y={156} width={100} height={280} rx={10} fill="#F8E7E2" stroke="#C47A70" strokeWidth={2} />
            <rect x={288} y={178} width={76} height={236} rx={6} fill="#F7C7BE" opacity={0.95} />
            <path d="M300 150 q6 -14 0 -22" fill="none" stroke="#C5CDD4" strokeWidth={2} />
            <path d="M326 152 q7 -16 0 -26" fill="none" stroke="#C5CDD4" strokeWidth={2} />
          </g>
        )}
        {has('cyl') && (
          <g onPointerDown={onCyl} style={{ cursor: 'grab', touchAction: 'none' }}>
            <rect x={cylAt.x - 6} y={cylAt.y - 8} width={70} height={230} fill="transparent" />
            <Cylinder x={cylAt.x} y={cylAt.y} width={48} height={190} spec={CYL_SPEC} value={state.water === 'cyl' ? WATER_ML : 0} size={0.9} />
          </g>
        )}
        {has('metal') && drag?.what !== 'metal' && state.metal !== 'table' && <MetalBody x={metalHome.x} y={metalHome.y} temp={metalT} />}
        {has('metal') && (drag?.what === 'metal' || state.metal === 'table') && <MetalBody x={metalAt.x} y={metalAt.y} temp={metalT} />}
        {has('metal') && (
          <g onPointerDown={onMetal} style={{ cursor: 'grab', touchAction: 'none' }}>
            <circle cx={metalAt.x} cy={metalAt.y + 16} r={28} fill="transparent" />
          </g>
        )}
        {has('thermo') && (
          <g onPointerDown={onThermo} style={{ cursor: 'grab', touchAction: 'none' }}>
            <rect x={thermoAt.x - 26} y={thermoAt.y - 14} width={68} height={thermoAt.h + 46} fill="transparent" />
            <Thermometer x={thermoAt.x} y={thermoAt.y} height={thermoAt.h} spec={T_SPEC} value={shown} size={0.72} />
          </g>
        )}
        <g onClick={() => setTable(true)} style={{ cursor: 'pointer' }}>
          <rect x={300} y={78} width={88} height={52} rx={8} fill="#FBF6EC" stroke="#CDB892" strokeWidth={1.5} />
          <text x={344} y={100} textAnchor="middle" fontSize={12} fontWeight={800} fill="#23211E">
            Таблица c
          </text>
          <text x={344} y={116} textAnchor="middle" fontSize={11} fill="#6B655C">
            вещества
          </text>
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
            water: id === 'cyl' || id === 'cal' ? 'none' : s.water,
            metal: id === 'metal' ? 'table' : s.metal,
            probe: 'cal',
            stirred: false,
          }))
        }
      >
        <Controls>
          <button className="btn small" disabled={readOnly || !has('cyl') || state.water !== 'none'} onClick={() => patch({ water: 'cyl' })}>
            Набрать воду
          </button>
          <button className="btn small" disabled={readOnly || state.water !== 'cyl'} onClick={() => patch({ water: 'cal' })}>
            В калориметр
          </button>
          <button className="btn small" disabled={readOnly || state.metal !== 'table' || !has('scale')} onClick={() => patch({ metal: 'scale' })}>
            На весы
          </button>
          <button className="btn small" disabled={readOnly || state.metal !== 'scale' || !has('boil')} onClick={() => patch({ metal: 'boil' })}>
            В кипяток
          </button>
          <button className="btn small" disabled={readOnly || !metalHot || state.water !== 'cal'} onClick={() => patch({ metal: 'cal', probe: 'cal' })}>
            В воду
          </button>
          <button className="btn small" disabled={readOnly || !inCal || state.stirred} onClick={() => patch({ stirred: true })}>
            Перемешать
          </button>
          <button className="btn small ghost" disabled={readOnly || !has('thermo')} onClick={() => patch({ probe: state.probe === 'cal' ? 'boil' : 'cal' })}>
            {state.probe === 'cal' ? 'К кипятку' : 'К воде'}
          </button>
        </Controls>
      </KitTray>
      <Zoom
        open={zoom}
        title="Термометр"
        viewBox={`${thermo.x - 46} ${thermo.y + thermo.h - (shown / 100) * thermo.h - 40} 130 88`}
        onClose={() => setZoom(false)}
      >
        <rect x={thermo.x - 60} y={thermo.y - 20} width={160} height={thermo.h + 70} fill="#F6EEDC" />
        <Thermometer x={thermo.x} y={thermo.y} height={thermo.h} spec={T_SPEC} value={shown} />
      </Zoom>
      {table && (
        <Sheet open onClose={() => setTable(false)}>
          <h3>Удельные теплоёмкости</h3>
          <p className="sub">Сравни свой результат c с таблицей.</p>
          <table style={{ width: '100%', borderCollapse: 'collapse', fontSize: 16 }}>
            <tbody>
              {SUBSTANCES.map((s) => (
                <tr key={s.name}>
                  <td style={{ padding: '8px 4px', borderBottom: '1px solid #E4D3B4' }}>{s.name}</td>
                  <td style={{ padding: '8px 4px', borderBottom: '1px solid #E4D3B4', textAlign: 'right', fontWeight: 800 }}>{s.c}</td>
                </tr>
              ))}
            </tbody>
          </table>
          <button className="btn block" style={{ marginTop: 12 }} onClick={() => setTable(false)}>
            Закрыть
          </button>
        </Sheet>
      )}
    </>
  );
}

const cOf = (v: Record<string, number>) => specificHeat(v.m / 1000, v.mw / 1000, v.tw, v.t, v.th);

export const VIII_2: LabModule<State> = {
  id: 'viii-2',
  grade: 'VIII',
  n: 2,
  title: 'Измерение удельной теплоемкости вещества',
  short: 'Теплоёмкость',
  goal: 'Измерить удельную теплоёмкость металла по нагреванию воды в калориметре.',
  steps: [
    'Взвесь цилиндр и запиши массу $m$.',
    'Налей в калориметр 100 мл воды, запиши $m_в$ и $t_в$.',
    'Прогрей цилиндр в кипятке до 100 °C и запиши $t_ц$.',
    'Перенеси цилиндр в воду, перемешай и дождись равновесия.',
    'По конечной температуре найди $c$ и вещество по таблице.',
  ],
  equipment: [
    { title: 'Калориметр' },
    { title: 'Весы', note: '0…100 г, цена деления 5 г' },
    { title: 'Термометр', note: '0…100 °C, цена деления 1 °C' },
    { title: 'Цилиндр на нити', note: 'неизвестный металл' },
    { title: 'Мензурка', note: '0…150 мл' },
    { title: 'Сосуд с кипятком' },
  ],
  initial: { placed: [], water: 'none', metal: 'table', probe: 'cal', stirred: false },
  Bench: CapacityBench,
  notebook: {
    columns: [
      { key: 'm', label: 'm', unit: 'г', digits: 0, tol: 2.5 },
      { key: 'mw', label: 'm_в', unit: 'г', digits: 0, tol: 2.5 },
      { key: 'tw', label: 't_в', unit: '°C', digits: 0, tol: 0.5 },
      { key: 'th', label: 't_ц', unit: '°C', digits: 0, tol: 0.5 },
      { key: 't', label: 't', unit: '°C', digits: 1, tol: 0.5 },
    ],
    result: {
      key: 'c',
      label: 'c',
      unit: 'Дж/(кг·°C)',
      digits: 0,
      formula: 'c = \\frac{4200\\,m_в(t-t_в)}{m(t_ц-t)}',
      calc: (rows) => (rows.length ? cOf(rows[rows.length - 1]) : null),
      truth: CYLINDER_C,
      rel: 0.08,
    },
    minRows: 1,
    conclusion: 'удельная теплоёмкость около 900 Дж/(кг·°C) — по таблице это алюминий.',
  },
  slip: (page: Page) => {
    if (!page.rows.length) return page;
    const rows = page.rows.map((r) => ({ ...r, values: { ...r.values } }));
    const v = rows[0].values;
    v.t = Math.round(RAW * 10) / 10;
    const c = cOf(v);
    if (c !== null) v.c = Math.round(c);
    return { rows, result: v.c };
  },
};
