import { useEffect, useRef, useState } from 'react';
import { Zoom } from '../../instruments/Zoom';
import { buzz, clamp, quantize, useDrag } from '../../input/drag';
import { Handle } from '../../input/Handle';
import { Controls, KitTray, LabStage, toggle } from '../kit';
import type { Page } from '../notebook';
import type { BenchProps, LabModule } from '../types';
import { Beaker, Rod, levelY } from './pieces';
import { MENZURKA, V1, V_BODY, levelVolume } from './volume.physics';

const SPEC = { min: MENZURKA.min, max: MENZURKA.max, minor: MENZURKA.minor, major: MENZURKA.major };
const BK = { x: 108, y: 52, w: 132, h: 400 };
const BODY_W = 46;
const BODY_H = 72;
const HOOK_Y = 28;

const yTop = (depth: number) => {
  const rest = 86;
  const full = levelY(BK.y, BK.h, SPEC, V1 + V_BODY) + 18;
  return rest + clamp(depth, 0, 1) * (full - rest);
};

type State = { placed: string[]; depth: number };

const KIT = [
  { id: 'beaker', title: 'Мензурка' },
  { id: 'body', title: 'Цилиндр' },
];

function VolumeBench({ state, setState, log, readOnly }: BenchProps<State>) {
  const svg = useRef<SVGSVGElement>(null);
  const has = (id: string) => state.placed.includes(id);
  const [live, setLive] = useState<number | null>(null);
  const [zoom, setZoom] = useState(false);
  const shown = live ?? state.depth;
  const volume = levelVolume(shown);
  const cx = BK.x + BK.w / 2;
  const top = yTop(shown);

  useEffect(() => {
    if (!has('beaker') || live !== null) return;
    const t = window.setTimeout(() => {
      if (state.depth < 0.04) log({ key: 'v1', value: V1 });
      if (state.depth > 0.98 && has('body')) log({ key: 'v2', value: V1 + V_BODY });
    }, 700);
    return () => window.clearTimeout(t);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [state.depth, state.placed.join('|'), live]);

  const commit = (depth: number) => {
    let d = clamp(depth, 0, 1);
    if (d > 0.9) d = 1;
    else if (d < 0.08) d = 0;
    else d = quantize(d, 0.05);
    setState((s) => ({ ...s, depth: d }));
    buzz(10);
  };

  const onDrag = useDrag(svg, {
    disabled: readOnly || !has('beaker') || !has('body'),
    start: (p) => {
      const t = yTop(state.depth);
      if (Math.abs(p.x - cx) < 40 && p.y > t - 16 && p.y < t + BODY_H + 16) return true;
      return false;
    },
    move: (p) => {
      const rest = 86;
      const full = yTop(1);
      setLive(clamp((p.y - rest) / (full - rest), 0, 1));
    },
    end: (p) => {
      if (state.depth < 0.04) log({ key: 'v1', value: V1 });
      const rest = 86;
      const full = yTop(1);
      commit((p.y - rest) / (full - rest));
      setLive(null);
    },
  });

  let coach: string | null = null;
  if (!has('beaker')) coach = 'Поставь мензурку';
  else if (!has('body')) coach = 'Возьми цилиндр на нити';
  else if (shown < 0.04 && live === null) coach = 'Сними уровень, потом опусти';
  else if (shown < 0.98) coach = 'Опусти цилиндр до конца';
  else coach = 'Коснись уровня — лупа';

  const yy = levelY(BK.y, BK.h, SPEC, volume);
  const zoomBox = `${BK.x - 12} ${yy - 52} ${BK.w + 86} 108`;

  return (
    <>
      <LabStage ref={svg} viewBox="0 0 400 540" label="Мензурка и цилиндр на нити" coach={coach} readOnly={readOnly}>
        <g onPointerDown={onDrag}>
          <rect width={400} height={540} fill="transparent" />
          {has('beaker') && (
            <>
              <text x={BK.x + BK.w / 2} y={18} textAnchor="middle" fontSize={15} fontWeight={800} fill="#23211E">
                Мензурка
              </text>
              <g onClick={() => !readOnly && setZoom(true)} style={{ cursor: readOnly ? 'default' : 'zoom-in' }}>
                <rect x={BK.x - 16} y={BK.y - 20} width={BK.w + 90} height={BK.h + 48} fill="transparent" />
              </g>
              {has('body') && <line x1={cx} x2={cx} y1={HOOK_Y} y2={top + 4} stroke="#5B6470" strokeWidth={1.4} />}
              <circle cx={cx} cy={HOOK_Y} r={4} fill="#5B6470" />
              <Beaker x={BK.x} y={BK.y} w={BK.w} h={BK.h} spec={SPEC} value={volume}>
                {has('body') && <Rod cx={cx} top={top} w={BODY_W} h={BODY_H} />}
              </Beaker>
              {has('body') && (
                <Handle
                  x={cx}
                  y={top + BODY_H / 2}
                  label="Цилиндр на нити"
                  value={state.depth}
                  min={0}
                  max={1}
                  step={1}
                  fine={0.05}
                  hit={32}
                  valueText={state.depth > 0.98 ? 'полностью в воде' : state.depth < 0.04 ? 'над водой' : 'погружается'}
                  disabled={readOnly}
                  onChange={(v) => commit(v)}
                  onPointerDown={onDrag}
                />
              )}
            </>
          )}
        </g>
      </LabStage>
      <KitTray
        items={KIT}
        placed={state.placed}
        readOnly={readOnly}
        onToggle={(id) => setState((s) => ({ ...s, placed: toggle(s.placed, id), depth: id === 'body' ? 0 : s.depth }))}
      >
        <Controls>
          <button className="btn small ghost" disabled={readOnly || !has('body') || state.depth === 0} onClick={() => commit(0)}>
            Вынуть
          </button>
          <button
            className="btn small"
            disabled={readOnly || !has('beaker') || !has('body') || state.depth === 1}
            onClick={() => {
              if (state.depth < 0.04) log({ key: 'v1', value: V1 });
              commit(1);
            }}
          >
            Опустить
          </button>
          <button className="btn small ghost" disabled={readOnly || !has('beaker')} onClick={() => setZoom(true)}>
            Лупа
          </button>
        </Controls>
      </KitTray>
      <Zoom open={zoom && has('beaker')} title="Нижний край мениска" viewBox={zoomBox} onClose={() => setZoom(false)}>
        <rect x={60} y={0} width={280} height={520} fill="#F4F8FB" />
        <Beaker x={BK.x} y={BK.y} w={BK.w} h={BK.h} spec={SPEC} value={volume} tick={1.2}>
          {has('body') && shown > 0.05 && <Rod cx={cx} top={top} w={BODY_W} h={BODY_H} />}
        </Beaker>
      </Zoom>
    </>
  );
}

export const VOLUME: LabModule<State> = {
  id: 'vii-3',
  grade: 'VII',
  n: 3,
  title: 'Измерение объема',
  short: 'Объём',
  goal: 'Измерить объём твёрдого тела по подъёму уровня воды в мензурке.',
  steps: [
    'Поставь мензурку и запиши начальный уровень воды $V_1$ по нижнему краю мениска.',
    'Опусти цилиндр на нити в воду полностью.',
    'Запиши уровень $V_2$.',
    'Объём тела $V = V_2 - V_1$. Один миллилитр — это 1 см³.',
  ],
  equipment: [
    { title: 'Мензурка с водой', note: '0–100 мл, цена деления 2 мл' },
    { title: 'Цилиндр на нити', note: 'металл' },
  ],
  initial: { placed: [], depth: 0 },
  Bench: VolumeBench,
  notebook: {
    columns: [
      { key: 'v1', label: 'V_1', unit: 'мл', digits: 0, tol: 1 },
      { key: 'v2', label: 'V_2', unit: 'мл', digits: 0, tol: 1 },
    ],
    derived: [{ key: 'V', label: 'V', unit: 'см^3', digits: 0, formula: 'V = V_2 - V_1', calc: (v) => v.v2 - v.v1 }],
    result: {
      key: 'V',
      label: 'V',
      unit: 'см^3',
      digits: 0,
      calc: (rows) => (rows.length ? rows[rows.length - 1].V : null),
      truth: V_BODY,
      rel: 0.06,
    },
    minRows: 1,
    conclusion: 'объём тела равен объёму вытесненной воды, 18 см³.',
  },
  // Записали конечный уровень как объём тела, не вычли V₁.
  slip: (page: Page) => {
    const rows = page.rows.map((r) => ({ ...r, values: { ...r.values } }));
    const last = rows[rows.length - 1]?.values;
    if (!last) return page;
    last.V = last.v2;
    return { rows, result: last.v2 };
  },
};
