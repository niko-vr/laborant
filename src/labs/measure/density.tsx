import { useEffect, useRef, useState } from 'react';
import { useSpring } from '../../bench/useSpring';
import { Zoom } from '../../instruments/Zoom';
import { buzz, clamp, quantize, snap, useDrag, type Pt } from '../../input/drag';
import { Handle } from '../../input/Handle';
import { Controls, KitTray, LabStage, toggle } from '../kit';
import type { Page } from '../notebook';
import type { BenchProps, LabModule } from '../types';
import { Beaker, Rod, levelY } from './pieces';
import { BODY_VOLUME, SAMPLE, V1, WEIGHTS, balanced, beamTilt, bodyMass, volumeLevel } from './density.physics';

const MASS = bodyMass(SAMPLE);
const SPEC = { min: 0, max: 100, minor: 2, major: 10 };
const PIVOT = { x: 200, y: 74 };
const HALF = 116;
const BK = { x: 108, y: 46, w: 136, h: 410 };
const BODY_W = 44;
const BODY_H = 68;

const SLOT: Pt[] = [0, 1, 2, 3, 4, 5, 6, 7, 8].map((i) =>
  i < 5 ? { x: 42 + i * 79, y: 330 } : { x: 78 + (i - 5) * 78, y: 418 },
);

type DragWhat = { kind: 'weight'; index: number } | { kind: 'body' };
type State = { placed: string[]; view: 'scales' | 'volume'; pan: number[]; body: 'idle' | 'pan' | 'hook'; depth: number };

const KIT = [
  { id: 'scales', title: 'Весы' },
  { id: 'weights', title: 'Разновесы' },
  { id: 'beaker', title: 'Мензурка' },
  { id: 'body', title: 'Тело' },
];

const yTop = (depth: number) => {
  const rest = 78;
  const full = levelY(BK.y, BK.h, SPEC, V1 + BODY_VOLUME) + 16;
  return rest + clamp(depth, 0, 1) * (full - rest);
};

function brass(x: number, y: number, g: number, wide = false) {
  const w = wide ? 62 : 34 + Math.min(26, g / 5);
  const h = wide ? 42 : 22;
  return (
    <g pointerEvents="none">
      <rect x={x - w / 2} y={y - h / 2} width={w} height={h} rx={5} fill="#E2C48A" stroke="#8A6A2E" strokeWidth={1.5} />
      <text x={x} y={y + (wide ? 5 : 4)} textAnchor="middle" fontSize={wide ? 15 : 11} fontWeight={800} fill="#3A2E16">
        {g} г
      </text>
    </g>
  );
}

function DensityBench({ state, setState, log, readOnly }: BenchProps<State>) {
  const svg = useRef<SVGSVGElement>(null);
  const has = (id: string) => state.placed.includes(id);
  const [drag, setDrag] = useState<(Pt & { what: DragWhat; hot: boolean }) | null>(null);
  const [live, setLive] = useState<number | null>(null);
  const [zoom, setZoom] = useState(false);
  const shown = live ?? state.depth;
  const held = drag?.what.kind === 'weight' ? drag.what.index : null;
  const onPan = held === null ? state.pan : state.pan.filter((i) => i !== held);
  const massLeft = state.body === 'pan' && has('body') && drag?.what.kind !== 'body' ? MASS : 0;
  const angle = useSpring(beamTilt(onPan, massLeft) * 13, -15, 15);
  const rad = (angle * Math.PI) / 180;
  const left = { x: PIVOT.x - Math.cos(rad) * HALF, y: PIVOT.y + Math.sin(rad) * HALF };
  const right = { x: PIVOT.x + Math.cos(rad) * HALF, y: PIVOT.y - Math.sin(rad) * HALF };
  const leftBowl = { x: left.x, y: left.y + 68 };
  const rightBowl = { x: right.x, y: right.y + 68 };
  const cx = BK.x + BK.w / 2;
  const top = yTop(shown);
  const volume = volumeLevel(state.body === 'hook' ? shown : 0);

  useEffect(() => {
    if (!has('scales') || !has('weights') || !has('body') || state.body !== 'pan' || drag) return;
    const t = window.setTimeout(() => {
      if (balanced(state.pan, MASS)) log({ key: 'm', value: MASS });
    }, 800);
    return () => window.clearTimeout(t);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [state.body, state.pan.join(','), state.placed.join('|'), drag]);

  useEffect(() => {
    if (state.view !== 'volume' || !has('beaker') || live !== null) return;
    const t = window.setTimeout(() => {
      if (state.depth < 0.04 || state.body !== 'hook') log({ key: 'v1', value: V1 });
      if (state.body === 'hook' && state.depth > 0.98) log({ key: 'v2', value: V1 + BODY_VOLUME });
    }, 700);
    return () => window.clearTimeout(t);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [state.view, state.depth, state.body, state.placed.join('|'), live]);

  const toggleWeight = (index: number) => {
    setState((s) => ({ ...s, pan: s.pan.includes(index) ? s.pan.filter((i) => i !== index) : [...s.pan, index] }));
    buzz(10);
  };

  const commitDepth = (depth: number) => {
    let d = clamp(depth, 0, 1);
    if (d > 0.9) d = 1;
    else if (d < 0.08) d = 0;
    else d = quantize(d, 0.05);
    setState((s) => ({ ...s, depth: d }));
    buzz(10);
  };

  const onPointer = useDrag<DragWhat>(svg, {
    disabled: readOnly,
    start: (p) => {
      if (state.view === 'volume') {
        if (!has('body') || state.body !== 'hook') return false;
        const t = yTop(state.depth);
        if (Math.abs(p.x - cx) < 42 && p.y > t - 18 && p.y < t + BODY_H + 12) return { kind: 'body' };
        return false;
      }
      if (has('body') && state.body !== 'hook') {
        const idle = state.body === 'pan' ? leftBowl : { x: 200, y: 236 };
        if (Math.hypot(p.x - idle.x, p.y - idle.y) < 40) return { kind: 'body' };
      }
      if (has('weights')) {
        for (const index of state.pan) {
          const i = state.pan.indexOf(index);
          const pos = { x: rightBowl.x, y: rightBowl.y - 10 - i * 18 };
          if (Math.hypot(p.x - pos.x, p.y - pos.y) < 26) return { kind: 'weight', index };
        }
        for (let index = 0; index < WEIGHTS.length; index += 1) {
          if (state.pan.includes(index)) continue;
          const s = SLOT[index];
          if (Math.abs(p.x - s.x) < 36 && Math.abs(p.y - s.y) < 28) return { kind: 'weight', index };
        }
      }
      return false;
    },
    move: (p, what) => {
      const target = what.kind === 'body' ? leftBowl : rightBowl;
      setDrag({ ...p, what, hot: !!snap(p, [target], 70, drag?.hot ? target : null) });
      if (what.kind === 'body' && state.view === 'volume') {
        const rest = 78;
        const full = yTop(1);
        setLive(clamp((p.y - rest) / (full - rest), 0, 1));
      }
    },
    end: (p, what) => {
      if (what.kind === 'body' && state.view === 'volume') {
        if (state.depth < 0.04) log({ key: 'v1', value: V1 });
        const rest = 78;
        const full = yTop(1);
        commitDepth((p.y - rest) / (full - rest));
        setLive(null);
        setDrag(null);
        return;
      }
      const target = what.kind === 'body' ? leftBowl : rightBowl;
      const hit = !!snap(p, [target], 70, drag?.hot ? target : null);
      if (what.kind === 'weight') {
        setState((s) => {
          const without = s.pan.filter((i) => i !== what.index);
          return { ...s, pan: hit ? [...without, what.index] : without };
        });
      } else if (hit) setState((s) => ({ ...s, body: 'pan' }));
      else if (state.body === 'pan') setState((s) => ({ ...s, body: 'idle' }));
      buzz(10);
      setDrag(null);
      setLive(null);
    },
    tap: (_, what) => {
      if (what.kind === 'weight') toggleWeight(what.index);
      else if (state.view === 'scales') setState((s) => ({ ...s, body: s.body === 'pan' ? 'idle' : 'pan' }));
    },
  });

  const tilt = beamTilt(state.pan, state.body === 'pan' ? MASS : 0);
  let coach: string | null = null;
  if (state.view === 'scales') {
    if (!has('scales')) coach = 'Поставь весы';
    else if (!has('weights')) coach = 'Возьми разновесы';
    else if (!has('body')) coach = 'Возьми тело';
    else if (state.body !== 'pan') coach = 'Положи тело на левую чашку';
    else if (tilt > 0.08) coach = 'Тело тяжелее — добавь гири';
    else if (tilt < -0.08) coach = 'Сними лишнюю гирю';
    else coach = 'Запиши сумму гирь';
  } else if (!has('beaker')) coach = 'Поставь мензурку';
  else if (state.body !== 'hook') coach = 'Перенеси тело к мензурке';
  else if (shown < 0.04) coach = 'Сними уровень, потом опусти';
  else if (shown < 0.98) coach = 'Опусти тело до конца';
  else coach = 'Коснись уровня — лупа';

  const yy = levelY(BK.y, BK.h, SPEC, volume);
  const zoomBox = `${BK.x - 10} ${yy - 50} ${BK.w + 84} 104`;

  return (
    <>
      <LabStage ref={svg} viewBox="0 0 400 540" label="Весы, разновесы и мензурка" coach={coach} readOnly={readOnly}>
        <g onPointerDown={onPointer}>
          <rect width={400} height={540} fill="transparent" />
          {state.view === 'scales' && has('scales') && (
            <g pointerEvents="none">
              <line x1={PIVOT.x - HALF} x2={PIVOT.x + HALF} y1={PIVOT.y} y2={PIVOT.y} stroke="#C4B8A4" strokeWidth={1.2} strokeDasharray="3 4" />
              <rect x={PIVOT.x - 7} y={PIVOT.y} width={14} height={128} rx={3} fill="#7D8590" />
              <rect x={PIVOT.x - 48} y={PIVOT.y + 122} width={96} height={12} rx={4} fill="#4A4F57" />
              <polygon points={`${PIVOT.x},${PIVOT.y - 10} ${PIVOT.x - 12},${PIVOT.y + 8} ${PIVOT.x + 12},${PIVOT.y + 8}`} fill="#4A4F57" />
              <line x1={left.x} y1={left.y} x2={right.x} y2={right.y} stroke="#4A4F57" strokeWidth={4} strokeLinecap="round" />
              {[left, right].map((end) => (
                <g key={end.x}>
                  <line x1={end.x} y1={end.y} x2={end.x - 26} y2={end.y + 68} stroke="#5B6470" strokeWidth={1.4} />
                  <line x1={end.x} y1={end.y} x2={end.x + 26} y2={end.y + 68} stroke="#5B6470" strokeWidth={1.4} />
                  <path d={`M${end.x - 34} ${end.y + 68} Q${end.x} ${end.y + 86} ${end.x + 34} ${end.y + 68}`} fill="#F4F7F8" stroke="#5B6470" strokeWidth={2} />
                </g>
              ))}
              {has('body') && state.body === 'pan' && drag?.what.kind !== 'body' && (
                <g>
                  <rect x={leftBowl.x - 22} y={leftBowl.y - 28} width={44} height={24} rx={4} fill="#8E99A4" stroke="#5B6470" strokeWidth={1.4} />
                  <text x={leftBowl.x} y={leftBowl.y - 12} textAnchor="middle" fontSize={10} fontWeight={800} fill="#23211E">
                    тело
                  </text>
                </g>
              )}
              {onPan.map((index, i) => (
                <g key={index}>{brass(rightBowl.x, rightBowl.y - 8 - i * 26, WEIGHTS[index])}</g>
              ))}
            </g>
          )}
          {state.view === 'scales' && has('weights') &&
            WEIGHTS.map((g, index) => (state.pan.includes(index) || (drag?.what.kind === 'weight' && drag.what.index === index) ? null : <g key={index}>{brass(SLOT[index].x, SLOT[index].y, g, true)}</g>))}
          {state.view === 'scales' && has('body') && state.body === 'idle' && drag?.what.kind !== 'body' && (
            <g pointerEvents="none">
              <rect x={174} y={214} width={52} height={32} rx={5} fill="#8E99A4" stroke="#5B6470" strokeWidth={1.5} />
              <text x={200} y={235} textAnchor="middle" fontSize={12} fontWeight={800} fill="#23211E">
                тело
              </text>
            </g>
          )}
          {state.view === 'scales' && drag?.hot && (
            <circle cx={drag.what.kind === 'body' ? leftBowl.x : rightBowl.x} cy={drag.what.kind === 'body' ? leftBowl.y : rightBowl.y} r={36} fill="none" stroke="#FF5B3A" strokeWidth={2} strokeDasharray="4 4" />
          )}
          {state.view === 'volume' && has('beaker') && (
            <>
              <g onClick={() => !readOnly && setZoom(true)} style={{ cursor: readOnly ? 'default' : 'zoom-in' }}>
                <rect x={BK.x - 20} y={BK.y - 16} width={BK.w + 96} height={BK.h + 40} fill="transparent" />
              </g>
              {state.body === 'hook' && <line x1={cx} x2={cx} y1={22} y2={top + 4} stroke="#5B6470" strokeWidth={1.4} />}
              <circle cx={cx} cy={22} r={4} fill="#5B6470" />
              <Beaker x={BK.x} y={BK.y} w={BK.w} h={BK.h} spec={SPEC} value={volume}>
                {state.body === 'hook' && has('body') && <Rod cx={cx} top={top} w={BODY_W} h={BODY_H} />}
              </Beaker>
              {state.body === 'hook' && has('body') && (
                <Handle
                  x={cx}
                  y={top + BODY_H / 2}
                  label="Тело на нити"
                  value={state.depth}
                  min={0}
                  max={1}
                  step={1}
                  hit={32}
                  valueText={state.depth > 0.98 ? 'полностью в воде' : 'над водой'}
                  disabled={readOnly}
                  onChange={(v) => commitDepth(v)}
                  onPointerDown={onPointer}
                />
              )}
            </>
          )}
          {drag && state.view === 'scales' && (drag.what.kind === 'weight' ? brass(drag.x, drag.y, WEIGHTS[drag.what.index], true) : (
            <g pointerEvents="none">
              <rect x={drag.x - 26} y={drag.y - 16} width={52} height={32} rx={5} fill="#FFB199" stroke="#5B6470" strokeWidth={1.5} />
              <text x={drag.x} y={drag.y + 5} textAnchor="middle" fontSize={12} fontWeight={800} fill="#23211E">
                тело
              </text>
            </g>
          ))}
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
            pan: id === 'weights' || id === 'scales' ? [] : s.pan,
            body: id === 'body' || id === 'scales' ? 'idle' : s.body,
            depth: 0,
            view: id === 'beaker' && !s.placed.includes('beaker') ? 'volume' : id === 'scales' && !s.placed.includes('scales') ? 'scales' : s.view,
          }))
        }
      >
        <Controls>
          {state.view === 'scales' && has('weights') && (
            <div className="chip-row" style={{ flex: '1 1 100%' }}>
              {WEIGHTS.map((g, index) => (
                <button key={index} type="button" aria-pressed={state.pan.includes(index)} disabled={readOnly || !has('scales')} onClick={() => toggleWeight(index)}>
                  {g} г
                </button>
              ))}
            </div>
          )}
          {state.view === 'scales' ? (
            <>
              <button className="btn small" disabled={readOnly || !has('scales') || !has('body')} onClick={() => { setState((s) => ({ ...s, body: s.body === 'pan' ? 'idle' : 'pan' })); buzz(10); }}>
                {state.body === 'pan' ? 'Снять тело' : 'На чашку'}
              </button>
              <button className="btn small ghost" disabled={readOnly || !has('beaker') || !has('body')} onClick={() => setState((s) => ({ ...s, view: 'volume', body: 'hook', depth: 0 }))}>
                В мензурку
              </button>
            </>
          ) : (
            <>
              <button className="btn small ghost" disabled={readOnly || !has('scales')} onClick={() => setState((s) => ({ ...s, view: 'scales', body: s.body === 'hook' ? 'idle' : s.body, depth: 0 }))}>
                На весы
              </button>
              <button className="btn small ghost" disabled={readOnly || state.body !== 'hook' || state.depth === 0} onClick={() => commitDepth(0)}>
                Вынуть
              </button>
              <button
                className="btn small"
                disabled={readOnly || !has('beaker') || state.body !== 'hook' || state.depth === 1}
                onClick={() => {
                  if (state.depth < 0.04) log({ key: 'v1', value: V1 });
                  commitDepth(1);
                }}
              >
                Опустить
              </button>
              <button className="btn small ghost" disabled={readOnly || !has('beaker')} onClick={() => setZoom(true)}>
                Лупа
              </button>
            </>
          )}
        </Controls>
      </KitTray>
      <Zoom open={zoom && state.view === 'volume' && has('beaker')} title="Нижний край мениска" viewBox={zoomBox} onClose={() => setZoom(false)}>
        <rect x={70} y={0} width={280} height={520} fill="#F4F8FB" />
        <Beaker x={BK.x} y={BK.y} w={BK.w} h={BK.h} spec={SPEC} value={volume} tick={1.2}>
          {state.body === 'hook' && shown > 0.05 && <Rod cx={cx} top={top} w={BODY_W} h={BODY_H} />}
        </Beaker>
      </Zoom>
    </>
  );
}

export const DENSITY: LabModule<State> = {
  id: 'vii-5',
  grade: 'VII',
  n: 5,
  title: 'Измерение плотности вещества',
  short: 'Плотность',
  goal: 'Найти плотность твёрдого тела по массе и объёму и узнать вещество по таблице.',
  steps: [
    'Поставь весы и уравновесь тело разновесами. Масса — сумма гирь на чашке.',
    'Запиши уровень воды $V_1$, опусти тело в мензурку полностью и запиши $V_2$.',
    'Объём $V = V_2 - V_1$, плотность $\\rho = \\frac{m}{V}$.',
    'Сравни с таблицей: алюминий 2,7; железо 7,8; медь 8,9 г/см³.',
  ],
  equipment: [
    { title: 'Учебные весы' },
    { title: 'Разновесы', note: '100, 50, 20, 20, 10, 5, 2, 2, 1 г' },
    { title: 'Мензурка', note: '0–100 мл, цена деления 2 мл' },
    { title: 'Тело на нити' },
  ],
  initial: { placed: [], view: 'scales', pan: [], body: 'idle', depth: 0 },
  Bench: DensityBench,
  notebook: {
    columns: [
      { key: 'm', label: 'm', unit: 'г', digits: 0, tol: 0.5 },
      { key: 'v1', label: 'V_1', unit: 'мл', digits: 0, tol: 1 },
      { key: 'v2', label: 'V_2', unit: 'мл', digits: 0, tol: 1 },
    ],
    derived: [
      { key: 'V', label: 'V', unit: 'см^3', digits: 0, formula: 'V = V_2 - V_1', calc: (v) => v.v2 - v.v1 },
      { key: 'rho', label: '\\rho', unit: 'г/см^3', digits: 2, formula: '\\rho = \\frac{m}{V}', calc: (v) => (v.V > 0 ? v.m / v.V : null), rel: 0.03 },
    ],
    result: {
      key: 'rho',
      label: '\\rho',
      unit: 'г/см^3',
      digits: 2,
      calc: (rows) => (rows.length ? rows[rows.length - 1].rho : null),
      truth: SAMPLE.rho,
      rel: 0.04,
    },
    minRows: 1,
    conclusion: 'плотность 2,7 г/см³ — это алюминий.',
  },
  // Объёмом тела посчитали конечный уровень, не вычли V₁.
  slip: (page: Page) => {
    const rows = page.rows.map((r) => ({ ...r, values: { ...r.values } }));
    const last = rows[rows.length - 1]?.values;
    if (!last) return page;
    last.V = last.v2;
    last.rho = Math.round((last.m / last.v2) * 100) / 100;
    return { rows, result: last.rho };
  },
};
