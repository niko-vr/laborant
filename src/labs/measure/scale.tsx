import { useEffect, useRef, useState } from 'react';
import { along } from '../../instruments/scale';
import { Ruler } from '../../instruments/Ruler';
import { Thermometer } from '../../instruments/Thermometer';
import { Zoom } from '../../instruments/Zoom';
import { buzz, useDrag, type Pt } from '../../input/drag';
import { Controls, KitTray, LabStage, toggle } from '../kit';
import type { Page } from '../notebook';
import type { BenchProps, LabModule } from '../types';
import { Beaker, Block, ReadingLine, levelY } from './pieces';
import { INSTRUMENTS, type ScaleInstrument } from './scale.physics';

const RULER = INSTRUMENTS[0];
const BEAKER = INSTRUMENTS[1];
const THERMO = INSTRUMENTS[2];

const COARSE = { min: 0, max: 15, minor: 0.5, major: 1 };
const FINE = { min: 0, max: 15, minor: 0.1, major: 1, mid: 0.5 as number };

const RX = 26;
const RY = 248;
const PPC = 22;
const RLEN = 15 * PPC;
const BAR_H = 34;
const BAR_Y = RY - BAR_H - 10;
const PARK_Y = 392;

const BK = { x: 72, y: 34, w: 156, h: 430 };
const TH = { x: 176, y: 24, h: 440 };
const THERMO_SPEC = { min: THERMO.min, max: THERMO.max, minor: THERMO.minor, major: THERMO.major };
const BEAKER_SPEC = { min: BEAKER.min, max: BEAKER.max, minor: BEAKER.minor, major: BEAKER.major };

type Focus = '' | 'ruler' | 'beaker' | 'thermo';
type ZoomKind = 'gaps' | 'read' | null;
type State = { placed: string[]; focus: Focus; bar: boolean };

const KIT = [
  { id: 'ruler', title: 'Линейка' },
  { id: 'beaker', title: 'Мензурка' },
  { id: 'thermo', title: 'Термометр' },
  { id: 'bar', title: 'Брусок' },
];

const cmX = (cm: number) => RX + cm * PPC;

function logInstrument(log: BenchProps<State>['log'], item: ScaleInstrument, withPointer: boolean) {
  const trial = item.trial;
  log({ key: 'N', value: Math.round(item.major / item.minor), trial });
  log({ key: 'A', value: item.major, trial });
  if (withPointer) log({ key: 'x', value: item.pointer, trial });
}

function ScaleBench({ state, setState, log, readOnly }: BenchProps<State>) {
  const svg = useRef<SVGSVGElement>(null);
  const has = (id: string) => state.placed.includes(id);
  const focus: Focus = state.focus || (has('ruler') ? 'ruler' : has('beaker') ? 'beaker' : has('thermo') ? 'thermo' : '');
  const [zoom, setZoom] = useState<ZoomKind>(null);
  const [drag, setDrag] = useState<(Pt & { hot: boolean }) | null>(null);

  const rulerReady = has('ruler');
  const barReady = rulerReady && has('bar') && state.bar;
  const beakerReady = has('beaker');
  const thermoReady = has('thermo');
  useEffect(() => {
    if (!rulerReady) return;
    const t = window.setTimeout(() => logInstrument(log, RULER, barReady), 700);
    return () => window.clearTimeout(t);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [rulerReady, barReady]);
  useEffect(() => {
    if (!beakerReady) return;
    const t = window.setTimeout(() => logInstrument(log, BEAKER, true), 700);
    return () => window.clearTimeout(t);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [beakerReady]);
  useEffect(() => {
    if (!thermoReady) return;
    const t = window.setTimeout(() => logInstrument(log, THERMO, true), 700);
    return () => window.clearTimeout(t);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [thermoReady]);

  const barW = RULER.pointer * PPC;
  const alignY = BAR_Y + BAR_H / 2;
  const onBar = useDrag(svg, {
    disabled: readOnly || !has('ruler') || !has('bar') || focus !== 'ruler',
    start: (p) => {
      const onPark = !state.bar && p.y > PARK_Y - 8 && p.y < PARK_Y + BAR_H + 16 && p.x > 20 && p.x < 40 + barW;
      const onScale = state.bar && p.y > BAR_Y - 16 && p.y < RY && p.x > RX - 8 && p.x < RX + barW + 8;
      if (onPark || onScale) return true;
      return false;
    },
    move: (p) => setDrag({ ...p, hot: Math.abs(p.y - alignY) < 48 }),
    end: (p) => {
      if (Math.abs(p.y - alignY) < 56) {
        setState((s) => ({ ...s, bar: true }));
        buzz(10);
      } else setState((s) => ({ ...s, bar: false }));
      setDrag(null);
    },
    tap: () => {
      setState((s) => ({ ...s, bar: !s.bar }));
      buzz(10);
    },
  });

  const open = (kind: ZoomKind) => {
    if (!readOnly) setZoom(kind);
  };

  let coach: string | null = null;
  if (!has('ruler') && !has('beaker') && !has('thermo')) coach = 'Поставь прибор из комплекта';
  else if (focus === 'ruler' && has('ruler') && has('bar') && !state.bar) coach = 'Приложи брусок к линейке';
  else if (focus === 'ruler' && has('ruler') && !has('bar')) coach = 'Возьми брусок';
  else if (focus) coach = 'Коснись шкалы — рассмотреть';
  else coach = 'Выбери прибор';

  const zoomView = (() => {
    if (focus === 'ruler' && zoom === 'gaps') return `${cmX(-0.85)} ${RY - 6} ${PPC * 3.8} 48`;
    if (focus === 'ruler' && zoom === 'read') return `${cmX(RULER.pointer) - PPC * 1.85} ${RY - 12} ${PPC * 4.2} 52`;
    if (focus === 'beaker') {
      const v = zoom === 'gaps' ? 50 : BEAKER.pointer;
      const yy = levelY(BK.y, BK.h, BEAKER_SPEC, v);
      return `${BK.x - 8} ${yy - 48} ${BK.w + 78} 96`;
    }
    const t = zoom === 'gaps' ? 25 : THERMO.pointer;
    const yy = TH.y + TH.h - along(THERMO_SPEC, t, TH.h);
    return `${TH.x - 48} ${yy - 36} 180 84`;
  })();

  const placedInstruments = (['ruler', 'beaker', 'thermo'] as const).filter((id) => has(id));

  return (
    <>
      <LabStage ref={svg} viewBox="0 0 400 540" label="Линейка, мензурка и термометр" coach={coach} readOnly={readOnly}>
        <g onPointerDown={onBar}>
          <rect width={400} height={540} fill="transparent" />
          {focus === 'ruler' && has('ruler') && (
            <g>
              <text x={200} y={36} textAnchor="middle" fontSize={16} fontWeight={800} fill="#23211E">
                Линейка
              </text>
              <text x={200} y={56} textAnchor="middle" fontSize={12} fontWeight={700} fill="#5F5A52">
                0–15 см
              </text>
              <g onClick={() => open(state.bar ? 'read' : 'gaps')} style={{ cursor: readOnly ? 'default' : 'zoom-in' }}>
                <rect x={RX - 16} y={RY - 8} width={RLEN + 36} height={52} fill="transparent" />
                <Ruler x={RX} y={RY} length={RLEN} spec={COARSE} />
              </g>
              {has('bar') && state.bar && !drag && (
                <g pointerEvents="none">
                  <Block x={RX} y={BAR_Y} w={barW} h={BAR_H} />
                  <ReadingLine x={cmX(RULER.pointer)} y1={BAR_Y - 6} y2={RY + 22} />
                </g>
              )}
              {has('bar') && !state.bar && !drag && <Block x={40} y={PARK_Y} w={barW} h={BAR_H} />}
              {drag?.hot && (
                <rect x={RX - 4} y={BAR_Y - 4} width={barW + 8} height={BAR_H + 8} rx={6} fill="none" stroke="#FF5B3A" strokeWidth={2} strokeDasharray="5 4" />
              )}
              {drag && <Block x={drag.x - barW / 2} y={drag.y - BAR_H / 2} w={barW} h={BAR_H} />}
            </g>
          )}
          {focus === 'beaker' && has('beaker') && (
            <g onClick={() => open('read')} style={{ cursor: readOnly ? 'default' : 'zoom-in' }}>
              <rect x={40} y={16} width={320} height={500} fill="transparent" />
              <text x={200} y={20} textAnchor="middle" fontSize={15} fontWeight={800} fill="#23211E">
                Мензурка
              </text>
              <Beaker x={BK.x} y={BK.y} w={BK.w} h={BK.h} spec={BEAKER_SPEC} value={BEAKER.pointer} tick={1.05} />
            </g>
          )}
          {focus === 'thermo' && has('thermo') && (
            <g onClick={() => open('read')} style={{ cursor: readOnly ? 'default' : 'zoom-in' }}>
              <rect x={40} y={8} width={320} height={520} fill="transparent" />
              <Thermometer x={TH.x} y={TH.y} height={TH.h} spec={THERMO_SPEC} value={THERMO.pointer} />
            </g>
          )}
        </g>
      </LabStage>
      <KitTray
        items={KIT}
        placed={state.placed}
        readOnly={readOnly}
        onToggle={(id) =>
          setState((s) => {
            const placed = toggle(s.placed, id);
            const ids = ['ruler', 'beaker', 'thermo'] as const;
            let focus = s.focus;
            if (id === 'ruler' || id === 'beaker' || id === 'thermo') {
              focus = placed.includes(id) ? id : placed.includes(s.focus) ? s.focus : (ids.find((k) => placed.includes(k)) ?? '');
            }
            return { ...s, placed, focus, bar: placed.includes('ruler') && placed.includes('bar') ? s.bar : false };
          })
        }
      >
        <Controls>
          {placedInstruments.length > 1 && (
            <div className="chip-row" style={{ flex: '1 1 100%', flexWrap: 'wrap', overflow: 'visible' }}>
              {placedInstruments.map((id) => {
                const item = INSTRUMENTS.find((it) => it.id === id)!;
                return (
                  <button key={id} type="button" aria-pressed={focus === id} disabled={readOnly} onClick={() => setState((s) => ({ ...s, focus: id }))}>
                    {item.title}
                  </button>
                );
              })}
            </div>
          )}
          {focus === 'ruler' && (
            <button className="btn small" disabled={readOnly || !has('ruler') || !has('bar')} onClick={() => { setState((s) => ({ ...s, bar: !s.bar })); buzz(10); }}>
              {state.bar ? 'Снять брусок' : 'Приложить брусок'}
            </button>
          )}
          <button className="btn small ghost" disabled={readOnly || !focus} onClick={() => open('gaps')}>
            Деления
          </button>
          <button className="btn small ghost" disabled={readOnly || !focus || (focus === 'ruler' && !state.bar)} onClick={() => open('read')}>
            Отсчёт
          </button>
        </Controls>
      </KitTray>
      <Zoom
        open={zoom !== null && !!focus}
        title={zoom === 'gaps' ? 'Промежутки между подписями' : 'Отсчёт по шкале'}
        viewBox={zoomView}
        onClose={() => setZoom(null)}
      >
        <rect x={-40} y={-80} width={600} height={700} fill="#FBF8F2" />
        {focus === 'ruler' && (
          <>
            <Ruler x={RX} y={RY} length={RLEN} spec={FINE} size={1.15} />
            {zoom === 'read' && state.bar && (
              <>
                <Block x={RX} y={BAR_Y} w={barW} h={BAR_H} />
                <ReadingLine x={cmX(RULER.pointer)} y1={BAR_Y - 4} y2={RY + 26} />
              </>
            )}
          </>
        )}
        {focus === 'beaker' && <Beaker x={BK.x} y={BK.y} w={BK.w} h={BK.h} spec={BEAKER_SPEC} value={BEAKER.pointer} tick={1.15} />}
        {focus === 'thermo' && <Thermometer x={TH.x} y={TH.y} height={TH.h} spec={THERMO_SPEC} value={THERMO.pointer} size={1.15} />}
      </Zoom>
    </>
  );
}

export const SCALE: LabModule<State> = {
  id: 'vii-1',
  grade: 'VII',
  n: 1,
  title: 'Определение цены деления шкалы измерительного прибора',
  short: 'Цена деления',
  goal: 'Определить цену деления линейки, мензурки и термометра и снять по шкале отсчёт.',
  steps: [
    'Поставь прибор на стол.',
    'Между двумя соседними подписями посчитай промежутки $N$. Разность подписей — $A$.',
    'Цена деления $C = \\frac{A}{N}$.',
    'Приложи брусок к нулю линейки и сними отсчёт по его краю.',
    'Так же сними уровень воды и показание термометра.',
  ],
  equipment: [
    { title: 'Линейка', note: '0–15 см, подписи через 1 см' },
    { title: 'Мензурка', note: '0–100 мл, подписи через 20 мл' },
    { title: 'Термометр', note: '−20…40 °C, подписи через 10 °C' },
    { title: 'Брусок' },
  ],
  initial: { placed: [], focus: '', bar: false },
  Bench: ScaleBench,
  notebook: {
    trial: { label: 'Прибор' },
    columns: [
      { key: 'N', label: 'N', unit: '', digits: 0, tol: 0.5 },
      { key: 'A', label: 'A', unit: '', digits: 0, tol: 0.5 },
      { key: 'x', label: 'x', unit: '', digits: 1, tol: 0.05 },
    ],
    derived: [
      {
        key: 'C',
        label: 'C',
        unit: '',
        digits: 1,
        formula: 'C = \\frac{A}{N}',
        calc: (v) => (v.N > 0 ? v.A / v.N : null),
        rel: 0.02,
      },
    ],
    minRows: 3,
    conclusion: 'цена деления: линейка 0,1 см, мензурка 4 мл, термометр 2 °C.',
  },
  // Взяли интервал между подписями за одно деление.
  slip: (page: Page) => {
    const rows = page.rows.map((r) => ({ ...r, values: { ...r.values } }));
    const row = rows.find((r) => r.trial === 'Линейка') ?? rows[0];
    if (!row) return page;
    row.values.C = row.values.A;
    return { ...page, rows };
  },
};
