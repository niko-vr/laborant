import { useEffect, useRef, useState } from 'react';
import { Ruler } from '../../instruments/Ruler';
import { Zoom } from '../../instruments/Zoom';
import { buzz, clamp, quantize, useDrag, type Pt } from '../../input/drag';
import { Handle } from '../../input/Handle';
import { Controls, KitTray, LabStage, toggle } from '../kit';
import type { Page } from '../notebook';
import type { BenchProps, LabModule } from '../types';
import { BAR_LENGTH, OFFSET, barEdges, lengthMm, maxOffset } from './length.physics';
import { Block, ReadingLine } from './pieces';

const COARSE = { min: 0, max: 15, minor: 0.5, major: 1 };
const FINE = { min: 0, max: 15, minor: 0.1, major: 1, mid: 0.5 };
const RX = 22;
const RY = 236;
const PPC = 23;
const RLEN = 15 * PPC;
const BAR_H = 36;
const BAR_Y = RY - BAR_H - 12;
const PARK = { x: 36, y: 400 };

type ZoomSide = 'left' | 'right' | null;
type State = { placed: string[]; on: boolean; offset: number };

const KIT = [
  { id: 'ruler', title: 'Линейка' },
  { id: 'bar', title: 'Брусок' },
];

const xOf = (cm: number) => RX + cm * PPC;
const barW = BAR_LENGTH * PPC;

function LengthBench({ state, setState, log, readOnly }: BenchProps<State>) {
  const svg = useRef<SVGSVGElement>(null);
  const has = (id: string) => state.placed.includes(id);
  const ready = has('ruler') && has('bar');
  const [zoom, setZoom] = useState<ZoomSide>(null);
  const [drag, setDrag] = useState<(Pt & { hot: boolean }) | null>(null);
  const edges = barEdges(state.offset);

  useEffect(() => {
    if (!ready || !state.on) return;
    const t = window.setTimeout(() => {
      const e = barEdges(state.offset);
      log({ key: 'l', value: e.left });
      log({ key: 'r', value: e.right });
    }, 650);
    return () => window.clearTimeout(t);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [state.on, state.offset, state.placed.join('|')]);

  const placeAt = (offset: number) => {
    setState((s) => ({ ...s, on: true, offset: quantize(clamp(offset, 0, maxOffset()), 0.1) }));
    buzz(10);
  };

  const onDrag = useDrag<'place' | 'slide'>(svg, {
    disabled: readOnly || !ready,
    start: (p) => {
      if (state.on && p.y > BAR_Y - 20 && p.y < RY + 8 && p.x > xOf(state.offset) - 12 && p.x < xOf(state.offset) + barW + 12) return 'slide';
      if (!state.on && p.y > PARK.y - 16 && p.y < PARK.y + BAR_H + 20 && p.x > PARK.x - 12 && p.x < PARK.x + barW + 12) return 'place';
      return false;
    },
    move: (p, mode) => {
      if (mode === 'slide') {
        const left = quantize(clamp((p.x - barW / 2 - RX) / PPC, 0, maxOffset()), 0.1);
        setState((s) => (s.offset === left ? s : { ...s, offset: left }));
        return;
      }
      const hot = p.y > BAR_Y - 30 && p.y < RY + 20;
      setDrag({ ...p, hot });
    },
    end: (p, mode) => {
      if (mode === 'slide') return;
      if (p.y > BAR_Y - 40 && p.y < RY + 24) placeAt((p.x - barW / 2 - RX) / PPC);
      setDrag(null);
    },
    tap: (_, mode) => {
      if (mode === 'place') placeAt(OFFSET);
    },
  });

  let coach: string | null = null;
  if (!has('ruler')) coach = 'Поставь линейку';
  else if (!has('bar')) coach = 'Возьми брусок';
  else if (!state.on && !drag) coach = 'Приложи брусок к линейке';
  else if (state.on && !drag) coach = 'Коснись края — миллиметры';

  const focusCm = zoom === 'left' ? edges.left : edges.right;
  const zoomBox = `${xOf(focusCm) - PPC * 2.2} ${RY - 14} ${PPC * 4.4} 56`;

  return (
    <>
      <LabStage ref={svg} viewBox="0 0 400 540" label="Линейка и брусок" coach={coach} readOnly={readOnly}>
        <g onPointerDown={onDrag}>
          <rect width={400} height={540} fill="transparent" />
          {has('ruler') && (
            <>
              <text x={200} y={48} textAnchor="middle" fontSize={16} fontWeight={800} fill="#23211E">
                Линейка
              </text>
              <g onClick={() => !readOnly && state.on && setZoom(zoom === 'left' ? 'right' : 'left')} style={{ cursor: state.on && !readOnly ? 'zoom-in' : 'default' }}>
                <rect x={RX - 14} y={RY - 6} width={RLEN + 32} height={54} fill="transparent" />
                <Ruler x={RX} y={RY} length={RLEN} spec={COARSE} />
              </g>
            </>
          )}
          {ready && state.on && !drag && (
            <g pointerEvents="none">
              <Block x={xOf(edges.left)} y={BAR_Y} w={barW} h={BAR_H} />
              <ReadingLine x={xOf(edges.left)} y1={BAR_Y - 8} y2={RY + 24} />
              <ReadingLine x={xOf(edges.right)} y1={BAR_Y - 8} y2={RY + 24} />
            </g>
          )}
          {ready && !state.on && !drag && <Block x={PARK.x} y={PARK.y} w={barW} h={BAR_H} />}
          {drag?.hot && (
            <rect
              x={xOf(OFFSET) - 3}
              y={BAR_Y - 4}
              width={barW + 6}
              height={BAR_H + 8}
              rx={6}
              fill="none"
              stroke="#FF5B3A"
              strokeWidth={2}
              strokeDasharray="5 4"
            />
          )}
          {drag && <Block x={drag.x - barW / 2} y={drag.y - BAR_H / 2} w={barW} h={BAR_H} />}
          {ready && state.on && (
            <Handle
              x={xOf(edges.left) + barW / 2}
              y={BAR_Y + BAR_H / 2}
              label="Брусок на линейке"
              value={state.offset}
              min={0}
              max={maxOffset()}
              step={0.1}
              hit={28}
              disabled={readOnly}
              onChange={(v) => placeAt(v)}
              onPointerDown={onDrag}
            />
          )}
        </g>
      </LabStage>
      <KitTray
        items={KIT}
        placed={state.placed}
        readOnly={readOnly}
        onToggle={(id) => setState((s) => ({ ...s, placed: toggle(s.placed, id), on: id === 'ruler' || id === 'bar' ? false : s.on }))}
      >
        <Controls>
          <button className="btn small" disabled={readOnly || !ready} onClick={() => (state.on ? setState((s) => ({ ...s, on: false })) : placeAt(OFFSET))}>
            {state.on ? 'Снять брусок' : 'Приложить брусок'}
          </button>
          <button className="btn small ghost" disabled={readOnly || !state.on || state.offset <= 0} onClick={() => placeAt(state.offset - 0.1)}>
            Левее
          </button>
          <button className="btn small ghost" disabled={readOnly || !state.on || state.offset >= maxOffset()} onClick={() => placeAt(state.offset + 0.1)}>
            Правее
          </button>
          <button className="btn small ghost" disabled={readOnly || !state.on} onClick={() => setZoom('left')}>
            Левый край
          </button>
          <button className="btn small ghost" disabled={readOnly || !state.on} onClick={() => setZoom('right')}>
            Правый край
          </button>
        </Controls>
      </KitTray>
      <Zoom open={zoom !== null && state.on} title={zoom === 'left' ? 'Левый край бруска' : 'Правый край бруска'} viewBox={zoomBox} onClose={() => setZoom(null)}>
        <rect x={0} y={160} width={420} height={160} fill="#FBF8F2" />
        <Ruler x={RX} y={RY} length={RLEN} spec={FINE} size={1.2} />
        <Block x={xOf(edges.left)} y={BAR_Y} w={barW} h={BAR_H} />
        <ReadingLine x={xOf(edges.left)} y1={BAR_Y - 6} y2={RY + 28} />
        <ReadingLine x={xOf(edges.right)} y1={BAR_Y - 6} y2={RY + 28} />
      </Zoom>
    </>
  );
}

export const LENGTH: LabModule<State> = {
  id: 'vii-2',
  grade: 'VII',
  n: 2,
  title: 'Измерение длины',
  short: 'Длина',
  goal: 'Измерить длину бруска линейкой как разность отсчётов двух краёв.',
  steps: [
    'Поставь линейку и приложи к ней брусок. Нуль шкалы не обязан совпасть с краем.',
    'Сними отсчёт левого края $l_1$ и правого края $l_2$. Цена деления 1 мм.',
    'Длина $L = l_2 - l_1$. Запиши её в сантиметрах и в миллиметрах.',
    'Погрешность отсчёта — половина цены деления, $\\pm 0{,}05$ см.',
  ],
  equipment: [
    { title: 'Линейка', note: '0–15 см, цена деления 1 мм' },
    { title: 'Брусок', note: 'деревянный' },
  ],
  initial: { placed: [], on: false, offset: OFFSET },
  Bench: LengthBench,
  notebook: {
    columns: [
      { key: 'l', label: 'l_1', unit: 'см', digits: 1, tol: 0.05 },
      { key: 'r', label: 'l_2', unit: 'см', digits: 1, tol: 0.05 },
    ],
    derived: [
      { key: 'L', label: 'L', unit: 'см', digits: 1, formula: 'L = l_2 - l_1', calc: (v) => Math.round((v.r - v.l) * 10) / 10 },
      { key: 'mm', label: 'L', unit: 'мм', digits: 0, formula: 'L_{мм} = L \\cdot 10', calc: (v) => (v.L ?? (v.r - v.l)) * 10 },
    ],
    result: {
      key: 'L',
      label: 'L',
      unit: 'см',
      digits: 1,
      calc: (rows) => (rows.length ? rows.reduce((s, r) => s + (r.L ?? 0), 0) / rows.length : null),
      truth: BAR_LENGTH,
      rel: 0.02,
    },
    minRows: 1,
    conclusion: `длина бруска ${BAR_LENGTH.toFixed(1).replace('.', ',')} см = ${lengthMm(BAR_LENGTH)} мм, погрешность отсчёта ±0,05 см.`,
  },
  // Записали правый край вместо длины: не вычли левый.
  slip: (page: Page) => {
    const rows = page.rows.map((r) => ({ ...r, values: { ...r.values } }));
    const last = rows[rows.length - 1]?.values;
    if (!last) return page;
    last.L = last.r;
    last.mm = Math.round(last.r * 10);
    return { rows, result: last.r };
  },
};
