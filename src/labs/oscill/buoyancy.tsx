import { useEffect, useRef, useState } from 'react';
import { useSpring } from '../../bench/useSpring';
import { buzz, clamp, useDrag } from '../../input/drag';
import { Handle } from '../../input/Handle';
import { Dynamometer, dynamometerHook } from '../../instruments/Dynamometer';
import { Zoom } from '../../instruments/Zoom';
import { along } from '../../instruments/scale';
import { Controls, KitTray, LabStage, toggle } from '../kit';
import type { Page } from '../notebook';
import type { BenchProps, LabModule } from '../types';

/** g школьного курса, Н/кг. */
export const G = 9.8;
export const WATER = 1000;
/** Объём каждого цилиндра, м³ (20 см³). */
export const VOLUME = 20e-6;

export const BODIES = [
  { id: 'al' as const, short: 'алюм.', name: 'алюминий', rho: 2700, color: '#D5DDE3' },
  { id: 'st' as const, short: 'сталь', name: 'сталь', rho: 7800, color: '#8E969E' },
];

export type BodyId = (typeof BODIES)[number]['id'];

export const bodyById = (id: BodyId | null) => BODIES.find((b) => b.id === id) ?? null;

export const weightInAir = (rho: number) => rho * VOLUME * G;
export const buoyantForce = (frac: number) => WATER * VOLUME * clamp(frac, 0, 1) * G;
export const weightInWater = (rho: number, frac = 1) => weightInAir(rho) - buoyantForce(frac);
export const forceFromWeights = (air: number, water: number) => air - water;

const DYNO = { len: 118, size: 0.68 };
const SPEC = { min: 0, max: 2, minor: 0.1, major: 0.5, mid: 0.1 };
const FINE = { min: 0, max: 2, minor: 0.02, major: 0.2, mid: 0.1 };
const CX = 212;
const CLAMP0 = 36;
const CLAMP1 = 148;
const STRING = 42;
const BODY_H = 70;
const BODY_W = 46;
const S0 = 348;
const RISE = 24;
const BEAKER = { x: 128, y: 300, w: 168, h: 188 };
const HOOK_OFF = dynamometerHook(0, DYNO.len, DYNO.size);

export function poseOf(depth: number, beaker: boolean) {
  const d = clamp(depth, 0, 1);
  const clampY = CLAMP0 + d * (CLAMP1 - CLAMP0);
  const hookY = clampY + HOOK_OFF;
  const bodyTop = hookY + STRING;
  if (!beaker) return { clampY, hookY, bodyTop, frac: 0, surface: S0 };
  let frac = 0;
  for (let i = 0; i < 8; i += 1) {
    const surface = S0 - frac * RISE;
    const bottom = bodyTop + BODY_H;
    if (bottom <= surface) frac = 0;
    else if (bodyTop >= surface) frac = 1;
    else frac = (bottom - surface) / BODY_H;
  }
  return { clampY, hookY, bodyTop, frac, surface: S0 - frac * RISE };
}

type State = { placed: string[]; hung: BodyId | null; depth: number };

const KIT = [
  { id: 'dyno', title: 'Динамометр' },
  { id: 'beaker', title: 'Сосуд с водой' },
  { id: 'al', title: 'Алюминий' },
  { id: 'st', title: 'Сталь' },
];

const PARK = { al: { x: 328, y: 448 }, st: { x: 376, y: 448 } };

const bLabel = (id: BodyId) => (id === 'al' ? 'алюм.' : 'сталь');

function Cylinder({ x, y, w, h, fill, label }: { x: number; y: number; w: number; h: number; fill: string; label: string }) {
  return (
    <g pointerEvents="none">
      <rect x={x - w / 2} y={y} width={w} height={h} rx={8} fill={fill} stroke="#5B6470" strokeWidth={1.5} />
      <ellipse cx={x} cy={y + 7} rx={w / 2 - 3} ry={5} fill="#fff" opacity={0.28} />
      <text x={x} y={y + h / 2 + 4} fontSize={w < 44 ? 9 : 11} fontWeight={800} textAnchor="middle" fill="#23211E">
        {label}
      </text>
    </g>
  );
}

function BuoyancyBench({ state, setState, log, readings, readOnly }: BenchProps<State>) {
  const svg = useRef<SVGSVGElement>(null);
  const has = (id: string) => state.placed.includes(id);
  const body = bodyById(has(state.hung ?? '') ? state.hung : null);
  const pose = poseOf(state.depth, has('beaker'));
  const target = body ? weightInWater(body.rho, pose.frac) : 0;
  const shown = useSpring(target, 0, 2.2);
  const [zoom, setZoom] = useState(false);
  const [ghost, setGhost] = useState<{ x: number; y: number; id: BodyId; hot: boolean } | null>(null);
  const depthRef = useRef(state.depth);
  depthRef.current = state.depth;
  const dragDepth = useRef(state.depth);

  const setDepth = (d: number, haptic = false) => {
    const next = clamp(d, 0, 1);
    const prevF = poseOf(depthRef.current, has('beaker')).frac;
    const nextF = poseOf(next, has('beaker')).frac;
    if (haptic && ((prevF < 0.98 && nextF >= 0.98) || (prevF > 0.04 && nextF <= 0.04))) buzz(10);
    setState((s) => ({ ...s, depth: next }));
  };

  const hang = (id: BodyId | null) => {
    if (!has('dyno')) return;
    if (id && !has(id)) return;
    setState((s) => ({ ...s, hung: id, depth: 0 }));
    buzz(10);
  };

  useEffect(() => {
    if (readOnly || !body || !has('dyno')) return;
    if (Math.abs(shown - target) > 0.02) return;
    const trial = body.short;
    const frac = pose.frac;
    const rho = body.rho;
    const id = window.setTimeout(() => {
      if (frac < 0.04) log({ key: 'P', value: weightInAir(rho), trial });
      else if (frac > 0.98 && has('beaker')) log({ key: 'Pw', value: weightInWater(rho, 1), trial });
    }, 550);
    return () => window.clearTimeout(id);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [shown, target, pose.frac, body?.id, state.placed.length, state.depth]);

  const onPointer = useDrag(svg, {
    disabled: readOnly || !has('dyno'),
    start: (p) => {
      const onClamp = Math.hypot(p.x - CX, p.y - pose.clampY) < 34;
      const onBody = !!body && Math.abs(p.x - CX) < 40 && p.y > pose.bodyTop - 16 && p.y < pose.bodyTop + BODY_H + 20;
      const onDyno = Math.abs(p.x - CX) < 36 && p.y > pose.clampY && p.y < pose.hookY;
      const park = (BODIES.find((b) => has(b.id) && state.hung !== b.id && Math.hypot(p.x - PARK[b.id].x, p.y - (PARK[b.id].y + 24)) < 36) ?? null)?.id ?? null;
      if (park) return { what: 'park' as const, id: park, scale: false };
      if (onClamp || onBody || onDyno) {
        dragDepth.current = depthRef.current;
        return { what: 'depth' as const, id: null, scale: onDyno && !onBody && !onClamp };
      }
      return false;
    },
    move: (p, ctx, from) => {
      if (ctx.what === 'depth') setDepth(dragDepth.current + (p.y - from.y) / (CLAMP1 - CLAMP0));
      else if (ctx.id) {
        const bodyY = poseOf(depthRef.current, has('beaker')).bodyTop + BODY_H / 2;
        const hot = Math.hypot(p.x - CX, p.y - bodyY) < 64 || Math.hypot(p.x - CX, p.y - poseOf(depthRef.current, false).hookY) < 52;
        setGhost({ x: p.x, y: p.y, id: ctx.id, hot });
      }
    },
    end: (p, ctx) => {
      if (ctx.what === 'park' && ctx.id) {
        const here = poseOf(depthRef.current, has('beaker'));
        const bodyY = here.bodyTop + BODY_H / 2;
        if (Math.hypot(p.x - CX, p.y - bodyY) < 64 || Math.hypot(p.x - CX, p.y - here.hookY) < 52) hang(ctx.id);
        setGhost(null);
      } else if (ctx.what === 'depth') {
        const f = poseOf(depthRef.current, has('beaker')).frac;
        if (f > 0.98 || f < 0.04) buzz(10);
      }
    },
    tap: (_p, ctx) => {
      if (ctx.what === 'park' && ctx.id) hang(ctx.id);
      else if (ctx.scale) setZoom(true);
    },
  });

  const needleY = pose.clampY + 18 * DYNO.size + 12 * DYNO.size + along(SPEC, clamp(shown, 0, 2), DYNO.len);
  const airLogged = body ? readings.some((r) => r.key === 'P' && r.trial === body.short) : false;
  const waterLogged = body ? readings.some((r) => r.key === 'Pw' && r.trial === body.short) : false;

  let coach: string | null = null;
  if (!has('dyno')) coach = 'Поставь динамометр';
  else if (!has('beaker')) coach = 'Поставь сосуд с водой';
  else if (!has('al') && !has('st')) coach = 'Возьми цилиндр';
  else if (!body) coach = 'Подвесь цилиндр на крючок';
  else if (pose.frac < 0.04 && !airLogged) coach = 'Сними вес в воздухе';
  else if (pose.frac < 0.98) coach = 'Опусти цилиндр в воду целиком';
  else if (!waterLogged) coach = 'Сними показание в воде';
  else if (!readings.some((r) => r.key === 'Pw' && r.trial !== body.short)) coach = 'Повтори со вторым цилиндром';
  else coach = 'Оба цилиндра измерены';

  const beakerBottom = BEAKER.y + BEAKER.h;

  return (
    <>
      <LabStage ref={svg} viewBox="0 0 400 540" label="Динамометр, сосуд с водой и два цилиндра" coach={coach} readOnly={readOnly}>
        <g onPointerDown={onPointer}>
          <rect width={400} height={540} fill="transparent" />
          {has('dyno') && (
            <g pointerEvents="none">
              <rect x={28} y={508} width={110} height={14} rx={4} fill="#4A4F57" />
              <rect x={58} y={24} width={10} height={486} rx={3} fill="#7D8590" />
              <rect x={58} y={pose.clampY - 5} width={CX - 58} height={10} rx={3} fill="#7D8590" />
              <rect x={46} y={pose.clampY - 11} width={26} height={22} rx={4} fill="#4A4F57" />
            </g>
          )}
          {has('beaker') && (
            <g pointerEvents="none">
              <path d={`M${BEAKER.x} ${BEAKER.y + 8} L${BEAKER.x + 8} ${beakerBottom} H${BEAKER.x + BEAKER.w - 8} L${BEAKER.x + BEAKER.w} ${BEAKER.y + 8}`} fill="#F7FBFD" stroke="#5B6470" strokeWidth={2} />
              <rect x={BEAKER.x + 10} y={pose.surface} width={BEAKER.w - 20} height={Math.max(0, beakerBottom - pose.surface - 2)} fill="#9FCFE6" />
              <path d={`M${BEAKER.x + 10} ${pose.surface} Q${CX} ${pose.surface + 5} ${BEAKER.x + BEAKER.w - 10} ${pose.surface}`} fill="none" stroke="#2C6C90" strokeWidth={1.8} />
              <line x1={BEAKER.x + 6} x2={BEAKER.x + 16} y1={S0} y2={S0} stroke="#8A6A2E" strokeWidth={1.4} />
              <text x={CX} y={beakerBottom - 16} fontSize={12} fontWeight={800} textAnchor="middle" fill="#2C6C90">
                вода
              </text>
              <path d={`M${BEAKER.x - 6} ${BEAKER.y + 6} h${BEAKER.w + 12}`} stroke="#5B6470" strokeWidth={3.2} strokeLinecap="round" />
            </g>
          )}
          {BODIES.filter((b) => has(b.id) && state.hung !== b.id && ghost?.id !== b.id).map((b) => (
            <Cylinder key={b.id} x={PARK[b.id].x} y={PARK[b.id].y} w={40} h={48} fill={b.color} label={b.short} />
          ))}
          {ghost && <Cylinder x={ghost.x} y={ghost.y - 24} w={40} h={48} fill={ghost.hot ? '#FFB199' : bodyById(ghost.id)!.color} label={bLabel(ghost.id)} />}
          {has('dyno') && body && (
            <g pointerEvents="none">
              <line x1={CX} y1={pose.hookY} x2={CX} y2={pose.bodyTop} stroke="#5B6470" strokeWidth={1.6} />
              <Cylinder x={CX} y={pose.bodyTop} w={BODY_W} h={BODY_H} fill={body.color} label={body.short} />
            </g>
          )}
          {has('dyno') && <Dynamometer x={CX} y={pose.clampY} length={DYNO.len} spec={SPEC} value={shown} size={DYNO.size} />}
          {has('dyno') && (
            <Handle
              x={CX}
              y={pose.clampY}
              label="Зажим динамометра"
              value={Math.round(state.depth * 100)}
              min={0}
              max={100}
              step={5}
              valueText={body ? (pose.frac > 0.98 ? 'цилиндр в воде' : pose.frac < 0.04 ? 'цилиндр в воздухе' : 'цилиндр входит в воду') : 'без груза'}
              disabled={readOnly}
              onChange={(v) => setDepth(v / 100, true)}
              hit={26}
            />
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
            const hung = s.hung && placed.includes(s.hung) && placed.includes('dyno') ? s.hung : null;
            return { ...s, placed, hung, depth: hung ? s.depth : 0 };
          })
        }
      >
        <Controls>
          <button className="btn ghost" disabled={readOnly || !has('dyno') || !has('al')} onClick={() => hang(state.hung === 'al' ? null : 'al')}>
            Алюминий
          </button>
          <button className="btn ghost" disabled={readOnly || !has('dyno') || !has('st')} onClick={() => hang(state.hung === 'st' ? null : 'st')}>
            Сталь
          </button>
          <button className="btn ghost" disabled={readOnly || !body || state.depth <= 0} onClick={() => setDepth(state.depth - 0.12, true)}>
            Выше
          </button>
          <button className="btn" disabled={readOnly || !body || state.depth >= 1} onClick={() => setDepth(state.depth + 0.12, true)}>
            Ниже
          </button>
        </Controls>
      </KitTray>
      <Zoom open={zoom} title="Шкала динамометра" viewBox={`${CX - 48} ${needleY - 32} 70 64`} onClose={() => setZoom(false)}>
        <rect x={CX - 60} y={needleY - 40} width={100} height={80} fill="#F6EEDC" />
        {has('dyno') && <Dynamometer x={CX} y={pose.clampY} length={DYNO.len} spec={FINE} value={shown} size={DYNO.size} />}
      </Zoom>
    </>
  );
}

const ARCH = buoyantForce(1);

export const BUOYANCY: LabModule<State> = {
  id: 'ix-10',
  grade: 'IX',
  n: 10,
  title: 'Изучение выталкивающей силы',
  short: 'Выталкивающая сила',
  goal: 'Найти выталкивающую силу, действующую на тела разной плотности и одинакового объёма, и выяснить, от чего она зависит.',
  steps: [
    'Поставь динамометр, сосуд с водой и оба цилиндра.',
    'Подвесь цилиндр и запиши его вес в воздухе $P$.',
    'Опусти цилиндр в воду целиком. Уровень воды поднимется, показание упадёт до $P\'$.',
    'Выталкивающая сила $F_A = P - P\'$. Повтори со вторым цилиндром.',
    'Сравни силы: объём тел один и тот же, массы разные.',
  ],
  equipment: [
    { title: 'Динамометр', note: '0–2 Н, цена деления 0,02 Н' },
    { title: 'Сосуд с водой' },
    { title: 'Алюминиевый цилиндр', note: '20 см³' },
    { title: 'Стальной цилиндр', note: '20 см³' },
  ],
  initial: { placed: [], hung: null, depth: 0 },
  Bench: BuoyancyBench,
  notebook: {
    trial: { label: 'тело' },
    columns: [
      { key: 'P', label: 'P', unit: 'Н', digits: 2, tol: 0.01 },
      { key: 'Pw', label: "P'", unit: 'Н', digits: 2, tol: 0.01 },
    ],
    derived: [{ key: 'F', label: 'F_A', unit: 'Н', digits: 2, formula: "F_A = P - P'", calc: (v) => v.P - v.Pw, rel: 0.06 }],
    result: {
      key: 'Fmean',
      label: '\\bar{F}',
      unit: 'Н',
      digits: 2,
      formula: '\\bar{F} = \\frac{F_1 + F_2}{2}',
      calc: (rows) => (rows.length ? rows.reduce((s, r) => s + r.F, 0) / rows.length : null),
      truth: ARCH,
      rel: 0.1,
    },
    minRows: 2,
    conclusion: 'у тел одинакового объёма выталкивающая сила одинаковая: она зависит от объёма вытесненной воды, а не от массы тела.',
  },
  // Частая ошибка: в последней строке за выталкивающую силу приняли показание динамометра в воде.
  slip: (page: Page) => {
    if (!page.rows.length) return page;
    const rows = page.rows.map((r) => ({ ...r, values: { ...r.values } }));
    const last = rows[rows.length - 1].values;
    last.F = last.Pw;
    const mean = rows.reduce((s, r) => s + r.values.F, 0) / rows.length;
    return { rows, result: Math.round(mean * 100) / 100 };
  },
};
