import { useEffect, useRef, useState } from 'react';
import { Handle } from '../../input/Handle';
import { buzz, clamp, quantize, useDrag } from '../../input/drag';
import { Zoom } from '../../instruments/Zoom';
import { Controls, KitTray, LabStage, toggle } from '../kit';
import type { Page } from '../notebook';
import type { BenchProps, LabModule } from '../types';
import { RailTicks, RAIL, ScreenView, cmToX, xToCm } from './rail';
import { THIN_LENS, focalFrom, imageFor, powerFrom, sharp, spotRadius } from './thinLens.physics';

type State = { placed: string[]; d: number; screen: number };

const KIT = [
  { id: 'candle', title: 'Свеча' },
  { id: 'lens', title: 'Собирающая линза' },
  { id: 'screen', title: 'Экран' },
];

function Candle({ x, y }: { x: number; y: number }) {
  return (
    <g pointerEvents="none">
      <rect x={x - 4} y={y - 8} width={8} height={26} fill="#F3D9A4" stroke="#B88A3E" strokeWidth={1} />
      <ellipse cx={x} cy={y - 14} rx={5} ry={9} fill="#FF9B55" opacity={0.85} />
      <ellipse cx={x} cy={y - 20} rx={3} ry={6} fill="#FFEE55" />
    </g>
  );
}

function LensIcon({ x, y }: { x: number; y: number }) {
  return (
    <g pointerEvents="none">
      <ellipse cx={x} cy={y - 8} rx={6} ry={34} fill="rgba(120,200,255,0.35)" stroke="#5B6470" strokeWidth={1.6} />
    </g>
  );
}

function ScreenImage({ x, y, spot, focused }: { x: number; y: number; spot: number; focused: boolean }) {
  const blur = focused ? 0 : Math.min(9, spot * 0.6);
  return (
    <g pointerEvents="none">
      <rect x={x - 5} y={y - 50} width={10} height={66} rx={2} fill="#F6EEDC" stroke="#5B6470" strokeWidth={1.4} />
      <g opacity={focused ? 1 : 0.7} filter={blur > 0.2 ? `blur(${blur}px)` : undefined}>
        <rect x={x - 2} y={y - 16} width={4} height={28} fill="#4A4F57" />
        <ellipse cx={x} cy={y - 22} rx={4} ry={7} fill="#FFEE55" opacity={0.5} />
      </g>
    </g>
  );
}

function Bench({ state, setState, log, readOnly }: BenchProps<State>) {
  const svg = useRef<SVGSVGElement>(null);
  const has = (id: string) => state.placed.includes(id);
  const ready = has('candle') && has('lens') && has('screen');
  const d = clamp(state.d, THIN_LENS.dMin, THIN_LENS.dMax);
  const screenMax = Math.min(THIN_LENS.imageMax, RAIL.max - d);
  const screen = clamp(state.screen, 2, screenMax);
  const candleX = cmToX(0);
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
    const nd = clamp(quantize(cm, 1, THIN_LENS.dMin), THIN_LENS.dMin, THIN_LENS.dMax);
    setState((s) => ({ ...s, d: nd, screen: Math.min(screen, RAIL.max - nd) }));
    buzz(10);
  };

  const setScreen = (dp: number) => {
    const max = Math.min(THIN_LENS.imageMax, RAIL.max - d);
    const ns = clamp(quantize(dp, 0.1, 2), 2, max);
    setState((s) => ({ ...s, screen: ns }));
    buzz(10);
  };

  const onRail = useDrag<'lens' | 'screen'>(svg, {
    disabled: readOnly || !ready,
    start: (p) => {
      if (has('lens') && Math.abs(p.x - lensX) < 26 && Math.abs(p.y - RAIL.y) < 50) return 'lens';
      if (has('screen') && Math.abs(p.x - screenX) < 26 && Math.abs(p.y - RAIL.y) < 50) return 'screen';
      return false;
    },
    move: (p, which) => {
      if (which === 'lens') setD(xToCm(p.x));
      else setScreen(xToCm(p.x) - d);
    },
  });

  let coach: string | null = null;
  if (!ready) coach = 'Поставь свечу, линзу и экран';
  else if (!focused) coach = 'Двигай экран, пока изображение свечи не станет чётким';
  else coach = 'Запиши d и d′; измени расстояние до свечи';

  return (
    <>
      <LabStage ref={svg} viewBox="0 0 400 540" label="Тонкая собирающая линза" coach={coach} readOnly={readOnly}>
        <rect width={400} height={540} fill="#F6EEDC" />
        <RailTicks />
        {ready && <ScreenView kind="candle" spot={spot} focused={focused} scale={screen / d} />}
        <g onPointerDown={onRail}>
          {has('candle') && <Candle x={candleX} y={RAIL.y} />}
          {has('lens') && (
            <Handle x={lensX} y={RAIL.y - 8} label="Линза" value={d} min={THIN_LENS.dMin} max={THIN_LENS.dMax} step={1} disabled={readOnly || !ready} onChange={setD}>
              <LensIcon x={lensX} y={RAIL.y} />
            </Handle>
          )}
          {has('screen') && (
            <Handle x={screenX} y={RAIL.y - 8} label="Экран" value={screen} min={2} max={screenMax} step={0.1} fine={0.1} disabled={readOnly || !ready} onChange={setScreen}>
              <ScreenImage x={screenX} y={RAIL.y} spot={spot} focused={focused} />
            </Handle>
          )}
        </g>
        {ready && (
          <g onClick={() => !readOnly && setZoom(true)} style={{ cursor: 'zoom-in' }}>
            <rect x={RAIL.x0} y={RAIL.y + 6} width={RAIL.x1 - RAIL.x0} height={56} fill="transparent" />
            <text x={200} y={RAIL.y + 76} fontSize={12} textAnchor="middle" fill="#8A6A2E">
              Коснись шкалы — лупа
            </text>
          </g>
        )}
      </LabStage>
      <KitTray items={KIT} placed={state.placed} readOnly={readOnly} onToggle={(id) => setState((s) => ({ ...s, placed: toggle(s.placed, id) }))}>
        <Controls>
          <button className="btn small ghost" disabled={readOnly || !ready} onClick={() => setD(d - 5)}>
            d − 5 см
          </button>
          <button className="btn small ghost" disabled={readOnly || !ready} onClick={() => setD(d + 5)}>
            d + 5 см
          </button>
          <button className="btn small ghost" disabled={readOnly || !ready} onClick={() => setScreen(screen - 0.5)}>
            Экран ←
          </button>
          <button className="btn small" disabled={readOnly || !ready} onClick={() => setScreen(screen + 0.5)}>
            Экран →
          </button>
        </Controls>
      </KitTray>
      <Zoom open={zoom} title="Расстояния на скамье" viewBox={`${RAIL.x0 - 8} ${RAIL.y + 8} ${RAIL.x1 - RAIL.x0 + 16} 76`} onClose={() => setZoom(false)}>
        <rect x={RAIL.x0 - 12} y={RAIL.y + 16} width={RAIL.x1 - RAIL.x0 + 24} height={48} fill="#F6EEDC" />
        <RailTicks />
        <line x1={candleX} x2={candleX} y1={RAIL.y + 2} y2={RAIL.y + 44} stroke="#FF9B55" strokeWidth={2} />
        <line x1={lensX} x2={lensX} y1={RAIL.y + 2} y2={RAIL.y + 44} stroke="#FF5B3A" strokeWidth={2} />
        <line x1={screenX} x2={screenX} y1={RAIL.y + 2} y2={RAIL.y + 44} stroke="#5B6470" strokeWidth={2} />
      </Zoom>
    </>
  );
}

export const XI_6: LabModule<State> = {
  id: 'xi-6',
  grade: 'XI',
  n: 6,
  title: 'Изучение тонкой собирающей линзы',
  short: 'Формула линзы',
  goal: 'Найти фокусное расстояние и оптическую силу тонкой собирающей линзы.',
  steps: [
    'Поставь свечу, линзу и экран на скамью.',
    'Сдвинь свечу на расстояние $d$ от линзы.',
    'Двигай экран, пока изображение не станет резким, и сними $d^{\\prime}$ по шкале.',
    'Повтори при другом $d$.',
    'По формуле тонкой линзы найди $F$ и $D = 1/F$.',
  ],
  equipment: [
    { title: 'Собирающая линза' },
    { title: 'Свеча' },
    { title: 'Экран' },
    { title: 'Оптическая скамья', note: 'шкала см' },
  ],
  initial: { placed: [], d: 30, screen: 25 },
  Bench,
  notebook: {
    columns: [
      { key: 'd', label: 'd', unit: 'см', digits: 0, tol: 0.5 },
      { key: 'dp', label: "d'", unit: 'см', digits: 1, tol: 0.5 },
    ],
    derived: [
      {
        key: 'F',
        label: 'F',
        unit: 'см',
        digits: 1,
        formula: "F = \\frac{d d'}{d + d'}",
        calc: (v) => focalFrom(v.d, v.dp),
        rel: 0.04,
      },
      {
        key: 'D',
        label: 'D',
        unit: 'дптр',
        digits: 2,
        formula: 'D = \\frac{1}{F}',
        calc: (v) => {
          const f = focalFrom(v.d, v.dp);
          return f && f > 0 ? powerFrom(f) : null;
        },
        rel: 0.05,
      },
    ],
    result: {
      key: 'Fmean',
      label: '\\bar{F}',
      unit: 'см',
      digits: 1,
      calc: (rows) => (rows.length ? rows.reduce((s, r) => s + (r.F ?? 0), 0) / rows.length : null),
      truth: THIN_LENS.f,
      rel: 0.08,
    },
    minRows: 2,
    conclusion: 'для разных d получается одно фокусное расстояние F ≈ 15 см, D ≈ 6,7 дптр.',
  },
  slip: (page: Page) => {
    const rows = page.rows.map((r) => ({ ...r, values: { ...r.values } }));
    if (rows.length) {
      const v = rows[0].values;
      v.dp = Math.round((imageFor(v.d) + 4) * 10) / 10;
      v.F = Math.round((focalFrom(v.d, v.dp) ?? 0) * 10) / 10;
      v.D = Math.round(powerFrom(v.F) * 100) / 100;
    }
    const result = rows.length ? Math.round((rows.reduce((s, r) => s + (r.values.F ?? 0), 0) / rows.length) * 10) / 10 : undefined;
    return { rows, result };
  },
};