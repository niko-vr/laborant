import { useEffect, useRef, useState } from 'react';
import { buzz, snap, useDrag, type Pt } from '../../input/drag';
import { Cylinder } from '../../instruments/Cylinder';
import { Thermometer } from '../../instruments/Thermometer';
import { Zoom } from '../../instruments/Zoom';
import { Controls, KitTray, LabStage, toggle } from '../kit';
import type { Page } from '../notebook';
import type { BenchProps, LabModule } from '../types';
import { near, useCreep } from './creep';
import {
  COLD_T,
  HOT_WATER_T,
  WATER_ML,
  displayedTemperature,
  joules,
  mixTemperature,
} from './heatPhysics';
import { LoggedMark, SpeedMark, Wood } from './marks';

const T_SPEC = { min: 0, max: 100, minor: 1, major: 10, mid: 5 };
const CYL_SPEC = { min: 0, max: 150, minor: 5, major: 50, mid: 25 };

const MOUTH = { x: 112, y: 214 };
const FAUCET = { x: 46, y: 118 };
const CYL_HOME = { x: 214, y: 196 };
const HOT_HOME = { x: 292, y: 168 };
const THERMO_CAL = { x: 78, y: 248, h: 175 };
const THERMO_HOT = { x: 326, y: 186, h: 108 };

type Where = 'none' | 'cyl' | 'cal';
type Probe = 'cal' | 'hot';
type State = { placed: string[]; cold: Where; poured: boolean; stirred: boolean; probe: Probe };
type DragWhat = 'cyl' | 'hot' | 'thermo';

const KIT = [
  { id: 'cal', title: 'Калориметр' },
  { id: 'thermo', title: 'Термометр' },
  { id: 'cyl', title: 'Мензурка' },
  { id: 'hot', title: 'Горячая вода' },
];

const mixT = mixTemperature(0.1, COLD_T, 0.1, HOT_WATER_T);
const rawT = displayedTemperature({ v1: WATER_ML, t1: COLD_T, v2: WATER_ML, t2: HOT_WATER_T, mixed: 1, stirred: 0 });

function Steam({ x, y }: { x: number; y: number }) {
  return (
    <g fill="none" stroke="#C5CDD4" strokeWidth={2} strokeLinecap="round" pointerEvents="none">
      <path d={`M${x - 12} ${y} q5 -12 0 -20`} />
      <path d={`M${x} ${y + 2} q6 -14 0 -24`} />
      <path d={`M${x + 12} ${y} q5 -10 0 -18`} />
    </g>
  );
}

function Beaker({ x, y, ml }: { x: number; y: number; ml: number }) {
  const w = 78;
  const h = 132;
  const innerTop = y + 16;
  const innerH = 104;
  const level = innerTop + innerH - (Math.max(0, Math.min(ml, 150)) / 150) * innerH;
  return (
    <g pointerEvents="none">
      <path d={`M${x + w - 4} ${y + 28} h16 v40 h-16`} fill="none" stroke="#7D8590" strokeWidth={3} />
      <path d={`M${x + 6} ${y} h${w - 12} l-6 ${h} h-${w - 24} z`} fill="#F7FBFD" stroke="#7D8590" strokeWidth={2} />
      {ml > 1 && (
        <>
          <path d={`M${x + 10} ${level} L${x + w - 14} ${level} L${x + w - 16} ${y + h - 4} H${x + 12} Z`} fill="#F0A090" opacity={0.9} />
          <line x1={x + 10} x2={x + w - 14} y1={level} y2={level} stroke="#C45C4E" strokeWidth={1.4} />
        </>
      )}
    </g>
  );
}

function Cup({ ml, color }: { ml: number; color: string }) {
  const x = 28;
  const y = 196;
  const w = 168;
  const h = 286;
  const ix = 46;
  const iy = 228;
  const iw = 132;
  const ih = 220;
  const level = iy + ih - 8 - (Math.max(0, Math.min(ml, 250)) / 250) * (ih - 20);
  return (
    <g pointerEvents="none">
      <rect x={x} y={y + h - 16} width={w} height={16} rx={4} fill="#5B6470" />
      <rect x={x + 8} y={y} width={w - 16} height={h - 10} rx={10} fill="#F3EFE6" stroke="#8A8175" strokeWidth={2} />
      <rect x={ix} y={iy} width={iw} height={ih} rx={6} fill="#FBF8F2" stroke="#D5CBBC" />
      {ml > 1 && <rect x={ix + 3} y={level} width={iw - 6} height={iy + ih - level - 3} fill={color} opacity={0.88} />}
    </g>
  );
}

function CompareBench({ state, setState, log, readings, readOnly }: BenchProps<State>) {
  const svg = useRef<SVGSVGElement>(null);
  const has = (id: string) => state.placed.includes(id);
  const [drag, setDrag] = useState<(Pt & { what: DragWhat }) | null>(null);
  const [zoom, setZoom] = useState(false);
  const [stream, setStream] = useState<'cold' | 'hot' | null>(null);

  const poured = state.poured;
  const probe = state.probe;
  let target = COLD_T;
  if (probe === 'hot' && !poured) target = HOT_WATER_T;
  else if (probe === 'cal' && poured) target = state.stirred ? mixT : rawT;
  const shown = useCreep(target);
  const moving = !near(shown, target, 0.35);

  const thermo = probe === 'hot' && !poured ? THERMO_HOT : THERMO_CAL;
  const cylMl = state.cold === 'cyl' ? WATER_ML : 0;
  const hotMl = poured ? 0 : WATER_ML;
  const calMl = state.cold === 'cal' ? (poured ? 200 : WATER_ML) : 0;
  const waterColor = !poured ? '#9CC8F2' : state.stirred ? '#E7A090' : '#F0B0A4';

  useEffect(() => {
    if (!has('cyl') || state.cold === 'none') return;
    const id = window.setTimeout(() => log({ key: 'm1', value: WATER_ML }), 450);
    return () => window.clearTimeout(id);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [state.cold, state.placed.length]);

  useEffect(() => {
    if (!has('hot') || poured) return;
    const id = window.setTimeout(() => log({ key: 'm2', value: WATER_ML }), 450);
    return () => window.clearTimeout(id);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [poured, state.placed.length]);

  useEffect(() => {
    if (!has('thermo') || !has('cal')) return;
    const id = window.setTimeout(() => {
      if (!near(shown, target, 0.35)) return;
      if (probe === 'hot' && has('hot') && !poured) log({ key: 't2', value: HOT_WATER_T });
      if (probe === 'cal' && state.cold === 'cal' && !poured) log({ key: 't1', value: COLD_T });
      if (probe === 'cal' && poured && state.stirred) log({ key: 't', value: mixT });
    }, 700);
    return () => window.clearTimeout(id);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [shown, target, probe, poured, state.stirred, state.cold, state.placed.length]);

  const fillCold = () => {
    if (readOnly || !has('cyl') || state.cold !== 'none') return;
    setState((s) => ({ ...s, cold: 'cyl' }));
    buzz(10);
  };
  const pourCold = () => {
    if (readOnly || state.cold !== 'cyl' || !has('cal')) return;
    setState((s) => ({ ...s, cold: 'cal' }));
    setStream('cold');
    window.setTimeout(() => setStream(null), 480);
    buzz(10);
  };
  const pourHot = () => {
    if (readOnly || poured || state.cold !== 'cal' || !has('hot')) return;
    setState((s) => ({ ...s, poured: true, probe: 'cal' }));
    setStream('hot');
    window.setTimeout(() => setStream(null), 560);
    buzz(10);
  };
  const stir = () => {
    if (readOnly || !poured || state.stirred) return;
    setState((s) => ({ ...s, stirred: true }));
    buzz(10);
  };
  const setProbe = (p: Probe) => {
    if (readOnly || !has('thermo')) return;
    setState((s) => ({ ...s, probe: p }));
    buzz(10);
  };

  const cylAt = drag?.what === 'cyl' ? { x: drag.x - 28, y: drag.y - 120 } : CYL_HOME;
  const thermoAt = drag?.what === 'thermo' ? { x: drag.x, y: drag.y - 80, h: thermo.h } : thermo;

  const onCyl = useDrag(svg, {
    disabled: readOnly || !has('cyl'),
    move: (p) => setDrag({ ...p, what: 'cyl' }),
    end: (p) => {
      const onTap = !!snap(p, [FAUCET], 56);
      const onCup = !!snap(p, [MOUTH], 72);
      if (state.cold === 'none' && onTap) fillCold();
      else if (state.cold === 'cyl' && onCup) pourCold();
      else buzz(8);
      setDrag(null);
    },
  });
  const onHot = useDrag(svg, {
    disabled: readOnly || !has('hot') || poured,
    move: (p) => setDrag({ ...p, what: 'hot' }),
    end: (p) => {
      if (snap(p, [MOUTH], 78)) pourHot();
      setDrag(null);
    },
  });
  const onThermo = useDrag(svg, {
    disabled: readOnly || !has('thermo'),
    move: (p) => setDrag({ ...p, what: 'thermo' }),
    end: (p) => {
      const toHot = has('hot') && !poured && !!snap(p, [{ x: THERMO_HOT.x, y: THERMO_HOT.y + 60 }], 70);
      const toCal = !!snap(p, [{ x: THERMO_CAL.x, y: THERMO_CAL.y + 80 }], 80);
      if (toHot) setProbe('hot');
      else if (toCal) setProbe('cal');
      setDrag(null);
    },
    tap: () => setZoom(true),
  });

  let coach: string | null = null;
  if (!has('cal') || !has('thermo') || !has('cyl') || !has('hot')) coach = 'Поставь приборы из комплекта';
  else if (state.cold === 'none') coach = 'Набери холодную воду из крана';
  else if (state.cold === 'cyl') coach = 'Перелей её в калориметр';
  else if (!readings.some((r) => r.key === 't1')) coach = 'Сними температуру холодной';
  else if (probe !== 'hot' && !readings.some((r) => r.key === 't2')) coach = 'Термометр — в горячую воду';
  else if (!readings.some((r) => r.key === 't2')) coach = moving ? 'Столбик ползёт к температуре' : 'Запиши температуру горячей';
  else if (!poured) coach = 'Перетащи сосуд в калориметр';
  else if (!state.stirred) coach = 'Перемешай воду';
  else if (moving) coach = 'Подожди, столбик ещё ползёт';
  else coach = 'Сними конечную температуру';

  const hotPos = drag?.what === 'hot' ? { x: drag.x - 39, y: drag.y - 70 } : HOT_HOME;
  const ring = drag?.what === 'hot' && snap(drag, [MOUTH], 78);

  return (
    <>
      <LabStage ref={svg} viewBox="0 0 400 540" label="Калориметр, мензурка и сосуд с горячей водой" coach={coach} readOnly={readOnly}>
        <Wood />
        <LoggedMark readings={readings} />
        <SpeedMark x={168} y={36} on={moving} />
        {has('cal') && <Cup ml={calMl} color={waterColor} />}
        {stream && (
          <path
            d={`M${stream === 'hot' ? hotPos.x + 30 : cylAt.x + 28} ${stream === 'hot' ? hotPos.y + 20 : cylAt.y + 20} Q${MOUTH.x} ${MOUTH.y - 30} ${MOUTH.x} ${MOUTH.y + 20}`}
            fill="none"
            stroke={stream === 'hot' ? '#E07A6A' : '#7EB4E0'}
            strokeWidth={6}
            strokeLinecap="round"
            pointerEvents="none"
          />
        )}
        <g>
          <circle cx={FAUCET.x} cy={FAUCET.y} r={22} fill="transparent" />
          <rect x={18} y={78} width={16} height={36} rx={3} fill="#7D8590" pointerEvents="none" />
          <rect x={18} y={108} width={36} height={10} rx={3} fill="#5B6470" pointerEvents="none" />
          <text x={14} y={148} fontSize={11} fontWeight={800} fill="#6B655C" pointerEvents="none">
            кран
          </text>
        </g>
        {has('cyl') && (
          <g onPointerDown={onCyl} style={{ cursor: 'grab', touchAction: 'none' }}>
            <rect x={cylAt.x - 8} y={cylAt.y - 8} width={78} height={250} fill="transparent" />
            <Cylinder x={cylAt.x} y={cylAt.y} width={52} height={210} spec={CYL_SPEC} value={cylMl} />
          </g>
        )}
        {has('hot') && (
          <g onPointerDown={onHot} style={{ cursor: poured ? 'default' : 'grab', touchAction: 'none' }}>
            <rect x={hotPos.x + 62} y={hotPos.y + 20} width={36} height={52} fill="transparent" />
            <Beaker x={hotPos.x} y={hotPos.y} ml={hotMl} />
            {!poured && <Steam x={hotPos.x + 36} y={hotPos.y - 4} />}
            <g transform={`translate(${hotPos.x + 62}, ${hotPos.y + 8})`} pointerEvents="none">
              {/* шкала сосуда: 0 снизу */}
              <line x1={0} x2={0} y1={16} y2={120} stroke="#9AA3AD" strokeWidth={1} />
            </g>
          </g>
        )}
        {has('hot') && !poured && drag?.what !== 'hot' && state.probe !== 'hot' && (
          <g pointerEvents="none">
            {([0, 50, 100, 150] as const).map((v) => {
              const yy = HOT_HOME.y + 16 + 104 - (v / 150) * 104;
              return (
                <g key={v}>
                  <line x1={HOT_HOME.x + 4} x2={HOT_HOME.x + (v % 50 === 0 ? 16 : 10)} y1={yy} y2={yy} stroke="#23211E" strokeWidth={v % 50 === 0 ? 1.4 : 1} />
                  {v % 50 === 0 && (
                    <text x={HOT_HOME.x - 2} y={yy + 3} fontSize={9} fontWeight={700} fill="#23211E" textAnchor="end">
                      {v}
                    </text>
                  )}
                </g>
              );
            })}
          </g>
        )}
        {has('thermo') && (
          <g onPointerDown={onThermo} style={{ cursor: 'grab', touchAction: 'none' }}>
            <rect x={thermoAt.x - 28} y={thermoAt.y - 16} width={70} height={thermoAt.h + 50} fill="transparent" />
            <Thermometer x={thermoAt.x} y={thermoAt.y} height={thermoAt.h} spec={T_SPEC} value={shown} size={0.78} />
          </g>
        )}
        {ring && <circle cx={MOUTH.x} cy={MOUTH.y} r={34} fill="none" stroke="#FF5B3A" strokeWidth={2.5} strokeDasharray="4 5" pointerEvents="none" />}
      </LabStage>
      <KitTray
        items={KIT}
        placed={state.placed}
        readOnly={readOnly}
        onToggle={(id) =>
          setState((s) => ({
            ...s,
            placed: toggle(s.placed, id),
            cold: id === 'cyl' || id === 'cal' ? 'none' : s.cold,
            poured: id === 'hot' || id === 'cal' ? false : s.poured,
            stirred: false,
            probe: 'cal',
          }))
        }
      >
        <Controls>
          <button className="btn small" disabled={readOnly || !has('cyl') || state.cold !== 'none'} onClick={fillCold}>
            Набрать холодную
          </button>
          <button className="btn small" disabled={readOnly || state.cold !== 'cyl'} onClick={pourCold}>
            В калориметр
          </button>
          <button className="btn small" disabled={readOnly || poured || state.cold !== 'cal' || !has('hot')} onClick={pourHot}>
            Перелить горячую
          </button>
          <button className="btn small" disabled={readOnly || !poured || state.stirred} onClick={stir}>
            Перемешать
          </button>
          <button
            className="btn small ghost"
            disabled={readOnly || !has('thermo') || (probe === 'hot' && poured)}
            onClick={() => setProbe(probe === 'cal' && !poured ? 'hot' : 'cal')}
          >
            {probe === 'cal' && !poured ? 'К горячей' : 'К калориметру'}
          </button>
        </Controls>
      </KitTray>
      <Zoom
        open={zoom}
        title="Термометр"
        viewBox={`${thermo.x - 40} ${thermo.y + thermo.h - ((shown / 100) * thermo.h) - 36} 120 80`}
        onClose={() => setZoom(false)}
      >
        <rect x={thermo.x - 50} y={thermo.y - 20} width={140} height={thermo.h + 60} fill="#F6EEDC" />
        <Thermometer x={thermo.x} y={thermo.y} height={thermo.h} spec={T_SPEC} value={shown} />
      </Zoom>
    </>
  );
}

export const VIII_1: LabModule<State> = {
  id: 'viii-1',
  grade: 'VIII',
  n: 1,
  title: 'Сравнение количества теплоты при теплообмене',
  short: 'Теплообмен',
  goal: 'Сравнить количество теплоты, которое отдаёт горячая вода и получает холодная при теплообмене.',
  steps: [
    'Поставь калориметр, термометр, мензурку и сосуд с горячей водой.',
    'Набери мензуркой 100 мл холодной воды и перелей в калориметр. Запиши $m_1$ и $t_1$.',
    'По шкале сосуда запиши $m_2$, термометром — $t_2$.',
    'Перетащи сосуд и перелей горячую воду. Перемешай и дождись, пока столбик остановится.',
    'Запиши $t$ и сравни $Q_1$ и $Q_2$.',
  ],
  equipment: [
    { title: 'Калориметр' },
    { title: 'Термометр', note: '0…100 °C, цена деления 1 °C' },
    { title: 'Мензурка', note: '0…150 мл, цена деления 5 мл' },
    { title: 'Сосуд с горячей водой', note: '100 мл, шкала 10 мл' },
  ],
  initial: { placed: [], cold: 'none', poured: false, stirred: false, probe: 'cal' },
  Bench: CompareBench,
  notebook: {
    columns: [
      { key: 'm1', label: 'm_1', unit: 'г', digits: 0, tol: 2.5 },
      { key: 't1', label: 't_1', unit: '°C', digits: 0, tol: 0.5 },
      { key: 'm2', label: 'm_2', unit: 'г', digits: 0, tol: 5 },
      { key: 't2', label: 't_2', unit: '°C', digits: 0, tol: 0.5 },
      { key: 't', label: 't', unit: '°C', digits: 0, tol: 0.5 },
    ],
    derived: [
      { key: 'Q1', label: 'Q_1', unit: 'кДж', digits: 1, formula: 'Q_1 = 4{,}2\\,m_1(t-t_1)/1000', calc: (v) => joules(v.m1, v.t - v.t1) / 1000, rel: 0.03 },
      { key: 'Q2', label: 'Q_2', unit: 'кДж', digits: 1, formula: 'Q_2 = 4{,}2\\,m_2(t_2-t)/1000', calc: (v) => joules(v.m2, v.t2 - v.t) / 1000, rel: 0.03 },
    ],
    result: {
      key: 'Q',
      label: '\\bar{Q}',
      unit: 'кДж',
      digits: 1,
      formula: '\\bar{Q} = (Q_1+Q_2)/2',
      calc: (rows) => (rows.length ? rows.reduce((s, r) => s + ((r.Q1 ?? 0) + (r.Q2 ?? 0)) / 2, 0) / rows.length : null),
      truth: 12.6,
      rel: 0.08,
    },
    minRows: 1,
    conclusion: 'после перемешивания Q₁ и Q₂ совпали: по 12,6 кДж. Теплота, отданная горячей водой, равна теплоте, полученной холодной.',
  },
  // Частая ошибка: записать температуру до перемешивания.
  slip: (page: Page) => {
    if (!page.rows.length) return page;
    const rows = page.rows.map((r) => ({ ...r, values: { ...r.values } }));
    const v = rows[rows.length - 1].values;
    v.t = Math.round(rawT);
    v.Q1 = Math.round((joules(v.m1, v.t - v.t1) / 1000) * 10) / 10;
    v.Q2 = Math.round((joules(v.m2, v.t2 - v.t) / 1000) * 10) / 10;
    const result = Math.round((rows.reduce((s, r) => s + (r.values.Q1 + r.values.Q2) / 2, 0) / rows.length) * 10) / 10;
    return { rows, result };
  },
};
