import { useEffect, useRef, useState } from 'react';
import { Handle } from '../../input/Handle';
import { buzz, clamp, quantize, useDrag } from '../../input/drag';
import { Zoom } from '../../instruments/Zoom';
import { Controls, KitTray, LabStage, toggle } from '../kit';
import type { Page } from '../notebook';
import type { BenchProps, LabModule } from '../types';
import { LENS_VIII, focalFrom, sharp, spotRadius } from './viii7.physics';
import { RailTicks, RAIL, ScreenView, cmToX, xToCm } from './rail';

type State = { placed: string[]; d: number; screen: number };

const KIT = [
  { id: 'source', title: 'Источник света' },
  { id: 'lens', title: 'Собирающая линза' },
  { id: 'screen', title: 'Экран' },
];

function SlitIcon({ x, y }: { x: number; y: number }) {
  return (
    <g pointerEvents="none">
      <rect x={x - 14} y={y - 36} width={28} height={52} rx={4} fill="#4A4F57" />
      <rect x={x - 3} y={y - 22} width={6} height={28} fill="#FFEE55" />
    </g>
  );
}

function LensIcon({ x, y }: { x: number; y: number }) {
  return (
    <g pointerEvents="none">
      <ellipse cx={x} cy={y - 8} rx={6} ry={34} fill="rgba(120,200,255,0.35)" stroke="#5B6470" strokeWidth={1.6} />
      <text x={x} y={y - 50} fontSize={11} fontWeight={700} textAnchor="middle" fill="#5B6470">
        линза
      </text>
    </g>
  );
}

function ScreenImage({ x, y, spot, focused }: { x: number; y: number; spot: number; focused: boolean }) {
  const w = focused ? 5 : Math.max(4, spot * 2.2);
  const blur = focused ? 0 : Math.min(8, spot * 0.55);
  return (
    <g pointerEvents="none">
      <rect x={x - 4} y={y - 48} width={8} height={60} rx={2} fill="#F6EEDC" stroke="#5B6470" strokeWidth={1.4} />
      <rect x={x - w / 2} y={y - 18} width={w} height={36} rx={1} fill="#FFEE55" opacity={focused ? 1 : 0.75} filter={blur > 0.2 ? `blur(${blur}px)` : undefined} />
    </g>
  );
}

function Bench({ state, setState, log, readOnly }: BenchProps<State>) {
  const svg = useRef<SVGSVGElement>(null);
  const has = (id: string) => state.placed.includes(id);
  const ready = has('source') && has('lens') && has('screen');
  const d = clamp(state.d, LENS_VIII.dMin, LENS_VIII.dMax);
  const screenMax = Math.min(LENS_VIII.screenMax, LENS_VIII.railMax - d);
  const screen = clamp(state.screen, LENS_VIII.screenMin, screenMax);
  const lensX = cmToX(d);
  const screenX = cmToX(d + screen);
  const focused = sharp(d, screen);
  const spot = spotRadius(d, screen);
  const [zoom, setZoom] = useState(false);

  useEffect(() => {
    if (!ready || !focused) return;
    const t = window.setTimeout(() => {
      const trial = `d=${d.toFixed(0)}`;
      log({ key: 'd', value: d, trial });
      log({ key: 'dp', value: screen, trial });
    }, 900);
    return () => window.clearTimeout(t);
  }, [ready, focused, d, screen, log]);

  const setD = (cm: number) => {
    const nd = clamp(quantize(cm, 1, LENS_VIII.dMin), LENS_VIII.dMin, LENS_VIII.dMax);
    const ns = Math.min(screen, LENS_VIII.railMax - nd);
    setState((s) => ({ ...s, d: nd, screen: ns }));
    buzz(10);
  };

  const setScreen = (cmFromLens: number) => {
    const max = Math.min(LENS_VIII.screenMax, LENS_VIII.railMax - d);
    const ns = clamp(quantize(cmFromLens, 0.1, LENS_VIII.screenMin), LENS_VIII.screenMin, max);
    setState((s) => ({ ...s, screen: ns }));
    buzz(10);
  };

  const onRail = useDrag<'lens' | 'screen'>(svg, {
    disabled: readOnly || !ready,
    start: (p) => {
      if (Math.abs(p.x - lensX) < 28 && Math.abs(p.y - RAIL.y) < 50) return 'lens';
      if (Math.abs(p.x - screenX) < 28 && Math.abs(p.y - RAIL.y) < 50) return 'screen';
      return false;
    },
    move: (p, which) => {
      if (which === 'lens') setD(xToCm(p.x));
      else setScreen(xToCm(p.x) - d);
    },
  });

  let coach: string | null = null;
  if (!ready) coach = 'Поставь источник, линзу и экран из комплекта';
  else if (!focused) coach = 'Двигай экран вдоль скамьи, пока щель не станет резкой';
  else coach = 'Запиши d и d′ в тетрадь; поставь линзу на другое расстояние';

  return (
    <>
      <LabStage ref={svg} viewBox="0 0 400 540" label="Оптическая скамья" coach={coach} readOnly={readOnly}>
        <rect width={400} height={540} fill="#F6EEDC" />
        <RailTicks />
        {ready && <ScreenView kind="slit" spot={spot} focused={focused} />}
        <g onPointerDown={onRail}>
          {has('source') && <SlitIcon x={cmToX(0)} y={RAIL.y} />}
          {has('lens') && (
            <Handle x={lensX} y={RAIL.y - 8} label="Линза на скамье" value={d} min={LENS_VIII.dMin} max={LENS_VIII.dMax} step={1} disabled={readOnly || !ready} onChange={setD}>
              <LensIcon x={lensX} y={RAIL.y} />
            </Handle>
          )}
          {has('screen') && (
            <Handle
              x={screenX}
              y={RAIL.y - 8}
              label="Экран"
              value={screen}
              min={LENS_VIII.screenMin}
              max={screenMax}
              step={0.1}
              fine={0.1}
              disabled={readOnly || !ready}
              onChange={setScreen}
            >
              <ScreenImage x={screenX} y={RAIL.y} spot={spot} focused={focused} />
            </Handle>
          )}
        </g>
        {ready && (
          <g onClick={() => !readOnly && setZoom(true)} style={{ cursor: 'zoom-in' }}>
            <rect x={RAIL.x0} y={RAIL.y + 8} width={RAIL.x1 - RAIL.x0} height={56} fill="transparent" />
            <text x={200} y={RAIL.y + 76} fontSize={12} textAnchor="middle" fill="#8A6A2E">
              Коснись шкалы — лупа
            </text>
          </g>
        )}
      </LabStage>
      <KitTray items={KIT} placed={state.placed} readOnly={readOnly} onToggle={(id) => setState((s) => ({ ...s, placed: toggle(s.placed, id) }))}>
        <Controls>
          <button className="btn small ghost" disabled={readOnly || !ready} onClick={() => setD(d - 5)}>
            Линза −5
          </button>
          <button className="btn small ghost" disabled={readOnly || !ready} onClick={() => setScreen(screen - 0.5)}>
            Экран ←
          </button>
          <button className="btn small" disabled={readOnly || !ready} onClick={() => setScreen(screen + 0.5)}>
            Экран →
          </button>
        </Controls>
      </KitTray>
      <Zoom open={zoom} title="Шкала скамьи" viewBox={`${RAIL.x0 - 10} ${RAIL.y + 10} ${RAIL.x1 - RAIL.x0 + 20} 80`} onClose={() => setZoom(false)}>
        <rect x={RAIL.x0 - 12} y={RAIL.y + 18} width={RAIL.x1 - RAIL.x0 + 24} height={50} fill="#F6EEDC" />
        <RailTicks />
        <line x1={cmToX(d)} x2={cmToX(d)} y1={RAIL.y + 4} y2={RAIL.y + 48} stroke="#FF5B3A" strokeWidth={2} />
        <line x1={cmToX(d + screen)} x2={cmToX(d + screen)} y1={RAIL.y + 4} y2={RAIL.y + 48} stroke="#5B6470" strokeWidth={2} />
      </Zoom>
    </>
  );
}

export const VIII_7: LabModule<State> = {
  id: 'viii-7',
  grade: 'VIII',
  n: 7,
  title: 'Измерение фокусного расстояния и оптической силы тонкой линзы',
  short: 'Линза на скамье',
  goal: 'Измерить фокусное расстояние и оптическую силу тонкой собирающей линзы.',
  steps: [
    'Поставь источник света со щелью, линзу и экран на оптическую скамью.',
    'Сдвинь линзу на расстояние $d$ от источника.',
    'Двигай экран, пока изображение щели не станет резким, и сними $d$ и $d^{\\prime}$ по шкале.',
    'Повтори опыт при другом $d$.',
    'Посчитай $f = \\frac{d d^{\\prime}}{d + d^{\\prime}}$ и среднее $f$.',
    'Найди оптическую силу $D = \\frac{1}{f}$ (фокус в метрах).',
  ],
  equipment: [
    { title: 'Источник света со щелью' },
    { title: 'Собирающая линза', note: 'F ≈ 10 см' },
    { title: 'Экран' },
    { title: 'Оптическая скамья', note: 'шкала 0–100 см, цена деления 1 мм у экрана' },
  ],
  initial: { placed: [], d: 30, screen: 20 },
  Bench,
  notebook: {
    columns: [
      { key: 'd', label: 'd', unit: 'см', digits: 0, tol: 0.5 },
      { key: 'dp', label: "d'", unit: 'см', digits: 1, tol: 0.5 },
    ],
    derived: [
      {
        key: 'f',
        label: 'f',
        unit: 'см',
        digits: 1,
        formula: "f = \\frac{d d'}{d + d'}",
        calc: (v) => (v.d > 0 && v.dp > 0 ? focalFrom(v.d, v.dp) : null),
        rel: 0.04,
      },
    ],
    result: {
      key: 'fmean',
      label: '\\bar{f}',
      unit: 'см',
      digits: 1,
      formula: '\\bar{f} = \\frac{f_1 + f_2}{2}',
      calc: (rows) => (rows.length ? rows.reduce((s, r) => s + (r.f ?? 0), 0) / rows.length : null),
      truth: LENS_VIII.f,
      rel: 0.08,
    },
    minRows: 2,
    conclusion: 'фокусное расстояние не зависит от расстояния до предмета: резкое изображение даёт одно и то же f ≈ 10 см, D ≈ 10 дптр.',
  },
  slip: (page: Page) => {
    if (page.rows.length < 1) return page;
    const rows = page.rows.map((r) => ({ ...r, values: { ...r.values } }));
    const last = rows[rows.length - 1].values;
    last.dp = Math.round((last.dp + 8) * 10) / 10;
    last.f = Math.round(focalFrom(last.d, last.dp) * 10) / 10;
    const result = Math.round(rows.reduce((s, r) => s + r.values.f, 0) / rows.length * 10) / 10;
    return { rows, result };
  },
};