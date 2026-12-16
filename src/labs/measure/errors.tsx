import { useEffect, useMemo, useRef, useState } from 'react';
import { along } from '../../instruments/scale';
import { Ruler } from '../../instruments/Ruler';
import { Thermometer } from '../../instruments/Thermometer';
import { Zoom } from '../../instruments/Zoom';
import { buzz, useDrag, type Pt } from '../../input/drag';
import { Controls, KitTray, LabStage, toggle } from '../kit';
import type { Page } from '../notebook';
import type { BenchProps, LabModule } from '../types';
import { MEASURES, relativeError } from './errors.physics';
import { Beaker, Block, ReadingLine, levelY } from './pieces';

const LENGTH = MEASURES[0];
const VOLUME = MEASURES[1];
const TIME = MEASURES[2];
const TEMP = MEASURES[3];

const COARSE = { min: 0, max: 15, minor: 0.5, major: 1 };
const FINE = { min: 0, max: 15, minor: 0.1, major: 1, mid: 0.5 };
const RX = 26;
const RY = 250;
const PPC = 22;
const RLEN = 15 * PPC;
const BAR_H = 34;
const BAR_Y = RY - BAR_H - 10;

const BK = { x: 78, y: 36, w: 150, h: 420 };
const BEAKER_SPEC = { min: 0, max: 100, minor: VOLUME.division, major: 20 };
const TH = { x: 176, y: 28, h: 430 };
const THERMO_SPEC = { min: -20, max: 40, minor: TEMP.division, major: 10 };
const WATCH = { cx: 200, cy: 268, r: 128 };

type Focus = '' | 'length' | 'volume' | 'time' | 'temp';
type State = { placed: string[]; focus: Focus; bar: boolean };

const KIT = [
  { id: 'ruler', title: 'Линейка' },
  { id: 'beaker', title: 'Мензурка' },
  { id: 'watch', title: 'Секундомер' },
  { id: 'thermo', title: 'Термометр' },
  { id: 'bar', title: 'Брусок' },
];

const cmX = (cm: number) => RX + cm * PPC;
const FOCUS_OF: Record<string, Focus> = { ruler: 'length', beaker: 'volume', watch: 'time', thermo: 'temp' };

function Watch({ cx, cy, r }: { cx: number; cy: number; r: number }) {
  const face = useMemo(() => {
    const marks = [];
    for (let i = 0; i < 50; i += 1) {
      const a = (i / 50) * Math.PI * 2;
      const major = i % 5 === 0;
      const x1 = cx + Math.sin(a) * (r - (major ? 18 : 9));
      const y1 = cy - Math.cos(a) * (r - (major ? 18 : 9));
      const x2 = cx + Math.sin(a) * r;
      const y2 = cy - Math.cos(a) * r;
      marks.push(<line key={i} x1={x1} y1={y1} x2={x2} y2={y2} stroke="#23211E" strokeWidth={major ? 2.2 : 1.15} />);
      if (major) {
        const label = i === 0 ? '0' : (i / 50).toFixed(1).replace('.', ',');
        marks.push(
          <text key={`t${i}`} x={cx + Math.sin(a) * (r + 20)} y={cy - Math.cos(a) * (r + 20) + 4} textAnchor="middle" fontSize={14} fontWeight={800} fill="#23211E">
            {label}
          </text>,
        );
      }
    }
    const small = [];
    for (let i = 0; i < 10; i += 1) {
      const a = (i / 10) * Math.PI * 2;
      small.push(<line key={`s${i}`} x1={cx + Math.sin(a) * 34} y1={cy - Math.cos(a) * 34} x2={cx + Math.sin(a) * 42} y2={cy - Math.cos(a) * 42} stroke="#23211E" strokeWidth={i % 5 === 0 ? 2 : 1.2} />);
      small.push(
        <text key={`sl${i}`} x={cx + Math.sin(a) * 26} y={cy - Math.cos(a) * 26 + 4} textAnchor="middle" fontSize={10} fontWeight={800} fill="#23211E">
          {i}
        </text>,
      );
    }
    return { marks, small };
  }, [cx, cy, r]);
  const big = TIME.value % 1;
  const whole = Math.floor(TIME.value);
  const a = big * Math.PI * 2;
  const b = (whole / 10) * Math.PI * 2;
  return (
    <g pointerEvents="none">
      <circle cx={cx} cy={cy} r={r + 8} fill="#FBF8F2" stroke="#5B6470" strokeWidth={2.4} />
      {face.marks}
      <circle cx={cx} cy={cy} r={44} fill="#FBF8F2" stroke="#5B6470" strokeWidth={1.6} />
      {face.small}
      <line x1={cx + Math.sin(b) * 4} y1={cy - Math.cos(b) * 4} x2={cx + Math.sin(b) * 21} y2={cy - Math.cos(b) * 21} stroke="#23211E" strokeWidth={2.4} strokeLinecap="round" />
      <line x1={cx + Math.sin(a) * 50} y1={cy - Math.cos(a) * 50} x2={cx + Math.sin(a) * (r - 16)} y2={cy - Math.cos(a) * (r - 16)} stroke="#E5484D" strokeWidth={3} strokeLinecap="round" />
      <circle cx={cx} cy={cy} r={4} fill="#4A4F57" />
    </g>
  );
}

function ErrorsBench({ state, setState, log, readOnly }: BenchProps<State>) {
  const svg = useRef<SVGSVGElement>(null);
  const has = (id: string) => state.placed.includes(id);
  const focus: Focus = state.focus || (has('ruler') ? 'length' : has('beaker') ? 'volume' : has('watch') ? 'time' : has('thermo') ? 'temp' : '');
  const [zoom, setZoom] = useState(false);
  const [drag, setDrag] = useState<(Pt & { hot: boolean }) | null>(null);
  const barW = LENGTH.value * PPC;

  const rulerReady = has('ruler') && state.bar;
  const beakerReady = has('beaker');
  const watchReady = has('watch');
  const thermoReady = has('thermo');
  useEffect(() => {
    if (!rulerReady) return;
    const t = window.setTimeout(() => {
      log({ key: 'C', value: LENGTH.division, trial: LENGTH.trial });
      log({ key: 'x', value: LENGTH.value, trial: LENGTH.trial });
    }, 700);
    return () => window.clearTimeout(t);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [rulerReady]);
  useEffect(() => {
    if (!beakerReady) return;
    const t = window.setTimeout(() => {
      log({ key: 'C', value: VOLUME.division, trial: VOLUME.trial });
      log({ key: 'x', value: VOLUME.value, trial: VOLUME.trial });
    }, 700);
    return () => window.clearTimeout(t);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [beakerReady]);
  useEffect(() => {
    if (!watchReady) return;
    const t = window.setTimeout(() => {
      log({ key: 'C', value: TIME.division, trial: TIME.trial });
      log({ key: 'x', value: TIME.value, trial: TIME.trial });
    }, 700);
    return () => window.clearTimeout(t);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [watchReady]);
  useEffect(() => {
    if (!thermoReady) return;
    const t = window.setTimeout(() => {
      log({ key: 'C', value: TEMP.division, trial: TEMP.trial });
      log({ key: 'x', value: TEMP.value, trial: TEMP.trial });
    }, 700);
    return () => window.clearTimeout(t);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [thermoReady]);

  const onBar = useDrag(svg, {
    disabled: readOnly || focus !== 'length' || !has('ruler') || !has('bar'),
    start: (p) => {
      const y0 = state.bar ? BAR_Y : 400;
      const x0 = state.bar ? RX : 36;
      if (p.y > y0 - 12 && p.y < y0 + BAR_H + 14 && p.x > x0 - 10 && p.x < x0 + barW + 10) return true;
      return false;
    },
    move: (p) => setDrag({ ...p, hot: Math.abs(p.y - (BAR_Y + BAR_H / 2)) < 46 }),
    end: (p) => {
      setState((s) => ({ ...s, bar: Math.abs(p.y - (BAR_Y + BAR_H / 2)) < 56 }));
      if (Math.abs(p.y - (BAR_Y + BAR_H / 2)) < 56) buzz(10);
      setDrag(null);
    },
    tap: () => {
      setState((s) => ({ ...s, bar: !s.bar }));
      buzz(10);
    },
  });

  let coach: string | null = null;
  if (!has('ruler') && !has('beaker') && !has('watch') && !has('thermo')) coach = 'Поставь прибор из комплекта';
  else if (focus === 'length' && !has('bar')) coach = 'Возьми брусок';
  else if (focus === 'length' && !state.bar) coach = 'Приложи брусок к нулю';
  else if (focus) coach = 'Коснись шкалы — лупа';

  const choices = (
    [
      ['length', 'ruler', 'Линейка'],
      ['volume', 'beaker', 'Мензурка'],
      ['time', 'watch', 'Часы'],
      ['temp', 'thermo', 'Термо'],
    ] as const
  ).filter(([, id]) => has(id));

  const zoomBox = (() => {
    if (focus === 'length') return `${cmX(LENGTH.value) - PPC * 1.85} ${RY - 12} ${PPC * 4.2} 52`;
    if (focus === 'volume') {
      const yy = levelY(BK.y, BK.h, BEAKER_SPEC, VOLUME.value);
      return `${BK.x - 8} ${yy - 46} ${BK.w + 78} 96`;
    }
    if (focus === 'temp') {
      const yy = TH.y + TH.h - along(THERMO_SPEC, TEMP.value, TH.h);
      return `${TH.x - 48} ${yy - 36} 180 84`;
    }
    const a = (TIME.value % 1) * Math.PI * 2;
    const tipX = WATCH.cx + Math.sin(a) * WATCH.r;
    const tipY = WATCH.cy - Math.cos(a) * WATCH.r;
    return `${tipX - 150} ${tipY - 56} 250 128`;
  })();

  return (
    <>
      <LabStage ref={svg} viewBox="0 0 400 540" label="Линейка, мензурка, секундомер и термометр" coach={coach} readOnly={readOnly}>
        <g onPointerDown={onBar}>
          <rect width={400} height={540} fill="transparent" />
          {focus === 'length' && has('ruler') && (
            <g>
              <text x={200} y={40} textAnchor="middle" fontSize={16} fontWeight={800} fill="#23211E">
                Линейка, 0–15 см
              </text>
              <g onClick={() => !readOnly && state.bar && setZoom(true)} style={{ cursor: state.bar && !readOnly ? 'zoom-in' : 'default' }}>
                <rect x={RX - 12} y={RY - 6} width={RLEN + 28} height={52} fill="transparent" />
                <Ruler x={RX} y={RY} length={RLEN} spec={COARSE} />
              </g>
              {has('bar') && state.bar && !drag && (
                <g pointerEvents="none">
                  <Block x={RX} y={BAR_Y} w={barW} h={BAR_H} />
                  <ReadingLine x={cmX(LENGTH.value)} y1={BAR_Y - 6} y2={RY + 22} />
                </g>
              )}
              {has('bar') && !state.bar && !drag && <Block x={36} y={400} w={barW} h={BAR_H} />}
              {drag && <Block x={drag.x - barW / 2} y={drag.y - BAR_H / 2} w={barW} h={BAR_H} />}
            </g>
          )}
          {focus === 'volume' && has('beaker') && (
            <g onClick={() => !readOnly && setZoom(true)} style={{ cursor: readOnly ? 'default' : 'zoom-in' }}>
              <rect x={40} y={12} width={330} height={510} fill="transparent" />
              <text x={200} y={24} textAnchor="middle" fontSize={15} fontWeight={800} fill="#23211E">
                Мензурка, 0–100 мл
              </text>
              <Beaker x={BK.x} y={BK.y} w={BK.w} h={BK.h} spec={BEAKER_SPEC} value={VOLUME.value} tick={1.05} />
            </g>
          )}
          {focus === 'time' && has('watch') && (
            <g onClick={() => !readOnly && setZoom(true)} style={{ cursor: readOnly ? 'default' : 'zoom-in' }}>
              <rect x={30} y={40} width={340} height={460} fill="transparent" />
              <Watch cx={WATCH.cx} cy={WATCH.cy} r={WATCH.r} />
            </g>
          )}
          {focus === 'temp' && has('thermo') && (
            <g onClick={() => !readOnly && setZoom(true)} style={{ cursor: readOnly ? 'default' : 'zoom-in' }}>
              <rect x={40} y={8} width={320} height={520} fill="transparent" />
              <Thermometer x={TH.x} y={TH.y} height={TH.h} spec={THERMO_SPEC} value={TEMP.value} />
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
            const keyOf = (f: Focus) => Object.entries(FOCUS_OF).find(([, v]) => v === f)?.[0];
            let focus = FOCUS_OF[id] && placed.includes(id) ? FOCUS_OF[id] : s.focus;
            if (!focus || !placed.includes(keyOf(focus) ?? '')) focus = Object.entries(FOCUS_OF).find(([k]) => placed.includes(k))?.[1] ?? '';
            return { ...s, placed, focus, bar: placed.includes('ruler') && placed.includes('bar') ? s.bar : false };
          })
        }
      >
        <Controls>
          {choices.length > 1 && (
            <div className="chip-row" style={{ flex: '1 1 100%', flexWrap: 'wrap', overflow: 'visible' }}>
              {choices.map(([id, , title]) => (
                <button key={id} type="button" aria-pressed={focus === id} disabled={readOnly} onClick={() => setState((s) => ({ ...s, focus: id }))}>
                  {title}
                </button>
              ))}
            </div>
          )}
          {focus === 'length' && (
            <button className="btn small" disabled={readOnly || !has('ruler') || !has('bar')} onClick={() => { setState((s) => ({ ...s, bar: !s.bar })); buzz(10); }}>
              {state.bar ? 'Снять брусок' : 'Приложить брусок'}
            </button>
          )}
          <button className="btn small ghost" disabled={readOnly || !focus || (focus === 'length' && !state.bar)} onClick={() => setZoom(true)}>
            Лупа
          </button>
        </Controls>
      </KitTray>
      <Zoom open={zoom && !!focus} title="Шкала крупно" viewBox={zoomBox} onClose={() => setZoom(false)}>
        <rect x={-20} y={-40} width={640} height={700} fill="#FBF8F2" />
        {focus === 'length' && (
          <>
            <Ruler x={RX} y={RY} length={RLEN} spec={FINE} size={1.15} />
            <Block x={RX} y={BAR_Y} w={barW} h={BAR_H} />
            <ReadingLine x={cmX(LENGTH.value)} y1={BAR_Y - 4} y2={RY + 26} />
          </>
        )}
        {focus === 'volume' && <Beaker x={BK.x} y={BK.y} w={BK.w} h={BK.h} spec={BEAKER_SPEC} value={VOLUME.value} tick={1.15} />}
        {focus === 'time' && <Watch cx={WATCH.cx} cy={WATCH.cy} r={WATCH.r} />}
        {focus === 'temp' && <Thermometer x={TH.x} y={TH.y} height={TH.h} spec={THERMO_SPEC} value={TEMP.value} size={1.15} />}
      </Zoom>
    </>
  );
}

const eps = (division: number, value: number) => relativeError(division, value);

export const ERRORS: LabModule<State> = {
  id: 'ix-1',
  grade: 'IX',
  n: 1,
  title: 'Определение абсолютной и относительной погрешностей прямых измерений',
  short: 'Погрешности',
  goal: 'Найти абсолютную и относительную погрешности прямых измерений и сравнить точность приборов.',
  steps: [
    'Сними отсчёт $x$ и цену деления $C$ линейки, мензурки, секундомера и термометра.',
    'Абсолютная погрешность $\\Delta = \\frac{C}{2}$.',
    'Относительная $\\varepsilon = \\frac{\\Delta}{x}\\cdot 100\\%$.',
    'У секундомера целые секунды — на малом циферблате, доли — на большом.',
    'Сравни $\\varepsilon$: чем она меньше, тем измерение точнее.',
  ],
  equipment: [
    { title: 'Линейка', note: 'цена деления 1 мм' },
    { title: 'Мензурка', note: 'цена деления 4 мл' },
    { title: 'Секундомер', note: 'цена деления 0,02 с' },
    { title: 'Термометр', note: 'цена деления 1 °C' },
  ],
  initial: { placed: [], focus: '', bar: false },
  Bench: ErrorsBench,
  notebook: {
    trial: { label: 'Величина' },
    columns: [
      { key: 'C', label: 'C', unit: '', digits: 2, tol: 0.005 },
      { key: 'x', label: 'x', unit: '', digits: 2, tol: 0.01 },
    ],
    derived: [
      { key: 'd', label: '\\Delta', unit: '', digits: 2, formula: '\\Delta = \\frac{C}{2}', calc: (v) => v.C / 2 },
      {
        key: 'e',
        label: '\\varepsilon',
        unit: '\\%',
        digits: 2,
        formula: '\\varepsilon = \\frac{C}{2x}\\cdot 100\\%',
        calc: (v) => (v.x > 0 ? eps(v.C, v.x) : null),
        rel: 0.03,
      },
    ],
    result: {
      key: 'emax',
      label: '\\varepsilon_{max}',
      unit: '\\%',
      digits: 2,
      formula: '\\varepsilon_{max}',
      calc: (rows) => (rows.length ? Math.max(...rows.map((r) => r.e ?? 0)) : null),
      truth: Math.max(...MEASURES.map((m) => relativeError(m.division, m.value))),
      rel: 0.05,
    },
    minRows: 4,
    conclusion: 'самое грубое измерение — объём воды, около 3 %; самое точное — длина.',
  },
  // Абсолютную погрешность взяли равной всей цене деления, не половине.
  slip: (page: Page) => {
    const rows = page.rows.map((r) => ({ ...r, values: { ...r.values } }));
    const row = rows.find((r) => r.trial === 'Объём') ?? rows[1];
    if (!row) return page;
    row.values.d = row.values.C;
    row.values.e = Math.round((row.values.C / row.values.x) * 100 * 100) / 100;
    const emax = Math.max(...rows.map((r) => r.values.e));
    return { rows, result: Math.round(emax * 100) / 100 };
  },
};
