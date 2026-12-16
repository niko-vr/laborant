import type { PointerEvent, ReactNode } from 'react';
import { Arrow, C, fadeIn, Label, num, Stage } from '../../kit';
import { MathText } from '../../math';
import type { Explainer, SceneProps } from '../../types';
import { clamp, Sub, svgPoint, useSmoothed } from './common';

const G = 9.8;
const MASS = 0.3;
const SIDE_CM = 5;
const PX_CM = 12;
const SIDE = SIDE_CM * PX_CM;
const CX = 115;
const WALL_L = 50;
const WALL_R = 190;
const WATER_Y = 172;
const VESSEL_BOTTOM = 268;
const CUP_L = 213;
const CUP_R = 298;
const CUP_TOP = 188;
const THREAD = 34;
const DYN_H = 56;
const F_SCALE = 18;
const SPOUT_X = 224;

const FA = (ro: number, d: number) => ro * G * (SIDE_CM * SIDE_CM * d * 1e-6);

const ON = { fa: 1, vol: 1, law: 1, pfluid: 1 };

function Scene({ params, t, beat, setParam }: SceneProps) {
  const free = beat === null;
  const { fa, vol, law, pfluid, ...rest } = params;
  const s = useSmoothed({ d: rest.d, ro: rest.ro }, t, 2.6);
  const moving = Math.abs(s.d - rest.d) > 0.04;

  const weight = MASS * G;
  const fA = FA(s.ro, s.d);
  const reading = weight - fA;

  const bottom = WATER_Y + s.d * PX_CM;
  const top = bottom - SIDE;
  const cy = top + SIDE / 2;
  const dynBottom = top - THREAD;
  const dynTop = dynBottom - DYN_H;
  const dipPx = s.d * PX_CM;
  const cupFill = s.d * PX_CM;
  const waterOpacity = 0.55 + ((s.ro - 800) / 400) * 0.4;

  const aFa = free || fa > 0 ? (free ? 1 : fadeIn(t, 0, 0.5)) : 0;
  const aVol = free || vol > 0 ? (free ? 1 : fadeIn(t, 0, 0.5)) : 0;
  const aLaw = free || law > 0 ? (free ? 1 : fadeIn(t, 0, 0.5)) : 0;
  const aWeightLiquid = free || pfluid > 0 ? (free ? 1 : fadeIn(t, 0, 0.5)) : 0;

  const drag = (e: PointerEvent<SVGGElement>) => {
    if (!free || !e.currentTarget.hasPointerCapture(e.pointerId)) return;
    const p = svgPoint(e);
    if (p) setParam('d', clamp(Math.round(((p.y + SIDE / 2 - WATER_Y) / PX_CM) * 10) / 10, 0, SIDE_CM));
  };

  const pointerY = dynTop + 8 + (reading / 3.2) * 38;

  return (
    <Stage label="Тело на динамометре погружается в воду">
      <path d={`M${WALL_L} ${WATER_Y} H${WALL_R} V${VESSEL_BOTTOM} H${WALL_L} Z`} fill={C.water} opacity={waterOpacity} />
      <path d={`M${CUP_L + 1.5} ${VESSEL_BOTTOM - cupFill} H${CUP_R - 1.5} V${VESSEL_BOTTOM - 1.5} H${CUP_L + 1.5} Z`} fill={C.water} opacity={waterOpacity} />
      {aVol > 0 && cupFill > 0.5 && (
        <rect x={CUP_L + 1.5} y={VESSEL_BOTTOM - cupFill} width={CUP_R - CUP_L - 3} height={Math.max(0, cupFill - 1.5)} fill={C.volt} opacity={0.35 * aVol} />
      )}
      <line
        x1={CUP_L + 1.5}
        y1={VESSEL_BOTTOM - cupFill}
        x2={CUP_R - 1.5}
        y2={VESSEL_BOTTOM - cupFill}
        stroke={C.volt}
        strokeWidth={2}
        opacity={cupFill > 0.5 ? 1 : 0}
      />

      <path
        d={`M${WALL_L} ${WATER_Y - 22} V${VESSEL_BOTTOM} H${WALL_R} V${WATER_Y} L${SPOUT_X} ${WATER_Y + 10}`}
        fill="none"
        stroke={C.ink}
        strokeWidth={3}
        strokeLinecap="round"
        strokeLinejoin="round"
      />
      <path
        d={`M${CUP_L} ${CUP_TOP} V${VESSEL_BOTTOM} H${CUP_R} V${CUP_TOP}`}
        fill="none"
        stroke={C.ink}
        strokeWidth={3}
        strokeLinecap="round"
        strokeLinejoin="round"
      />

      {moving && s.d > 0.05 && (
        <g>
          <line
            x1={SPOUT_X}
            y1={WATER_Y + 10}
            x2={SPOUT_X}
            y2={VESSEL_BOTTOM - cupFill}
            stroke={C.volt}
            strokeWidth={3.5}
            strokeLinecap="round"
            opacity={0.65}
          />
        </g>
      )}

      <line x1={CX} y1={0} x2={CX} y2={dynTop} stroke={C.ink2} strokeWidth={2} />
      <line x1={CX} y1={dynBottom} x2={CX} y2={top} stroke={C.ink2} strokeWidth={2} />
      <rect x={CX - 15} y={dynTop} width={30} height={DYN_H} rx={7} fill={C.paper} stroke={C.ink} strokeWidth={2.5} />
      {[0, 1, 2, 3].map((k) => (
        <line
          key={k}
          x1={CX - 15}
          y1={dynTop + 8 + (k / 3.2) * 38}
          x2={CX - 7}
          y2={dynTop + 8 + (k / 3.2) * 38}
          stroke={C.ink2}
          strokeWidth={1.5}
          strokeLinecap="round"
        />
      ))}
      <line x1={CX - 15} y1={pointerY} x2={CX + 15} y2={pointerY} stroke={C.spark} strokeWidth={3} strokeLinecap="round" />
      <Label x={CX - 22} y={dynTop + DYN_H / 2 + 5} size={13} color={C.ink2} anchor="end">
        m = 300 г
      </Label>
      <Label x={CX + 22} y={dynTop + DYN_H / 2 + 5} size={14} color={C.ink}>
        P = {num(reading, 2)} Н
      </Label>

      <g
        onPointerDown={(e) => {
          if (!free) return;
          e.currentTarget.setPointerCapture(e.pointerId);
          drag(e);
        }}
        onPointerMove={drag}
        style={free ? { cursor: 'grab', touchAction: 'none' } : undefined}
      >
        <rect x={CX - SIDE / 2 - 8} y={top - 8} width={SIDE + 16} height={SIDE + 16} fill="transparent" />
        <rect x={CX - SIDE / 2} y={top} width={SIDE} height={SIDE} rx={4} fill={C.line} stroke={C.ink} strokeWidth={2.5} />
        {dipPx > 0.5 && <rect x={CX - SIDE / 2 + 1.25} y={bottom - dipPx} width={SIDE - 2.5} height={Math.max(0, dipPx - 1.25)} fill={C.volt} opacity={0.35} />}
      </g>
      {aVol > 0 && dipPx > 18 && (
        <g opacity={aVol}>
          <MathText x={CX} y={bottom - dipPx / 2 + 5} anchor="middle" size={15} color={C.volt} tex="V" />
        </g>
      )}
      {aVol > 0 && cupFill > 18 && (
        <g opacity={aVol}>
          <MathText x={(CUP_L + CUP_R) / 2} y={VESSEL_BOTTOM - cupFill / 2 + 5} anchor="middle" size={15} color={C.volt} tex="V" />
        </g>
      )}
      <Label x={(CUP_L + CUP_R) / 2} y={288} anchor="middle" size={12} color={C.ink2}>
        вытесненная вода
      </Label>

      <Arrow x1={CX - 14} y1={cy} x2={CX - 14} y2={cy + weight * F_SCALE} color={C.spark} />
      <Label x={CX - 20} y={cy + weight * F_SCALE + 6} anchor="end" color={C.spark} size={14}>
        mg
      </Label>
      {aFa > 0 && fA * F_SCALE > 3 && (
        <g opacity={aFa}>
          <Arrow x1={CX + 14} y1={cy} x2={CX + 14} y2={cy - fA * F_SCALE} color={C.ok} />
          <MathText x={CX + 26} y={cy - fA * F_SCALE + 4} color={C.ok} size={14} tex="F_A" />
        </g>
      )}

      {(aWeightLiquid > 0 || free) && fA * F_SCALE > 3 && (
        <g opacity={aWeightLiquid}>
          <Arrow x1={(CUP_L + CUP_R) / 2} y1={CUP_TOP - 10 - fA * F_SCALE} x2={(CUP_L + CUP_R) / 2} y2={CUP_TOP - 10} color={C.ok} />
          <Label x={(CUP_L + CUP_R) / 2 + 8} y={CUP_TOP - 14 - (fA * F_SCALE) / 2 + 5} color={C.ok} size={13}>
            P<Sub>ж</Sub> = F<Sub>A</Sub>
          </Label>
        </g>
      )}

      {aLaw > 0 && (
        <g opacity={aLaw}>
          <MathText x={346} y={28} size={14} anchor="end" tex={"F_A = \\rho g V"} />
        </g>
      )}
      {free && (
        <>
          <Readout2 y={50} color={C.ok}>
            F<Sub>A</Sub> = {num(fA, 2)} Н
          </Readout2>
          <Readout2 y={70} color={C.ink2}>
            V = {num(SIDE_CM * SIDE_CM * s.d, 0)} см³
          </Readout2>
        </>
      )}
    </Stage>
  );
}

function Readout2({ y, color, children }: { y: number; color: string; children: ReactNode }) {
  return (
    <Label x={346} y={y} size={14} color={color} anchor="end">
      {children}
    </Label>
  );
}

export const archimedes: Explainer = {
  id: 'ix-archimedes',
  grade: 'IX',
  theme: 3,
  title: 'Закон Архимеда',
  initial: { d: 2.5, ro: 1000, ...ON },
  glossary: {
    F_A: { name: 'выталкивающая сила — сила Архимеда', unit: 'Н' },
    V: { name: 'объём погружённой части тела', unit: 'м³' },
    ρ: { name: 'плотность жидкости', unit: 'кг/м³' },
    P: { name: 'показание динамометра (сила натяжения пружины)', unit: 'Н' },
  },
  beats: [
    {
      chapter: 'явление',
      caption: 'Кубик на ниточке висит на динамометре — прибор показывает вес тела в ньютонах.',
      params: { d: 0, ro: 1000, fa: 0, vol: 0, law: 0, pfluid: 0 },
    },
    {
      chapter: 'явление',
      caption: 'Опускаем кубик в воду — стрелка динамометра сразу падает. В воде тело «легче».',
      params: { d: 2.5, ro: 1000, fa: 1, vol: 0, law: 0, pfluid: 0 },
    },
    {
      chapter: 'просто',
      caption: 'Вода как бы толкает тело вверх. Это выталкивающая сила — она против веса.',
      params: { d: 2.5, ro: 1000, fa: 1, vol: 0, law: 0, pfluid: 0 },
    },
    {
      chapter: 'просто',
      caption: 'Как в сосуд заливают воду: погружённая часть вытесняет ровно такой же объём жидкости.',
      params: { d: 2.5, ro: 1000, fa: 1, vol: 1, law: 0, pfluid: 0 },
    },
    {
      chapter: 'просто',
      caption: 'Погрузили кубик целиком — вытеснен весь его объём. Чем глубже в более плотной жидкости, тем сильнее толчок вверх.',
      params: { d: 5, ro: 1200, fa: 1, vol: 1, law: 0, pfluid: 0 },
    },
    {
      chapter: 'просто',
      caption: 'Вес вытесненной воды равен выталкивающей силе — это и есть закон Архимеда.',
      params: { d: 5, ro: 1200, fa: 1, vol: 1, law: 0, pfluid: 1 },
    },
    {
      chapter: 'формула',
      kind: 'formula',
      caption: 'Выталкивающая сила зависит от плотности жидкости, ускорения свободного падения и объёма погружённой части.',
      formula: 'F_A = \\rho g V',
      hl: ['F_A', 'ρ', 'g', 'V'],
      params: { d: 5, ro: 1000, ...ON },
    },
    {
      chapter: 'формула',
      kind: 'formula',
      caption: 'Динамометр показывает разность: вес минус помощь жидкости.',
      formula: 'P = mg - F_A',
      hl: ['P', 'm', 'g', 'F_A'],
      params: { d: 5, ro: 1000, ...ON },
    },
    {
      chapter: 'пример',
      kind: 'example',
      caption: 'Куб со стороной 5 см полностью в воде. Найдём выталкивающую силу и показание динамометра.',
      given: ['m = 0{,}3\\ кг', 'a = 5\\ см — сторона куба', '\\rho = 1000\\ кг/м^3', 'g = 10\\ м/с^2'],
      steps: [
        'V = a^3 = (0{,}05\\ м)^3 = 1{,}25 \\cdot 10^{-4}\\ м^3',
        'F_A = \\rho g V = 1000 \\cdot 10 \\cdot 1{,}25 \\cdot 10^{-4} = 1{,}25\\ Н',
        'mg = 0{,}3 \\cdot 10 = 3\\ Н',
        'P = mg - F_A = 3 - 1{,}25 = 1{,}75\\ Н',
      ],
      params: { d: 5, ro: 1000, ...ON },
    },
    {
      chapter: 'главное',
      kind: 'summary',
      caption: 'Кратко о законе Архимеда.',
      points: [
        'В жидкости на тело действует выталкивающая сила $F_A$ вверх.',
        '$F_A = \\rho g V$, где $V$ — объём части тела внутри жидкости.',
        'По закону Архимеда $F_A$ равна весу вытесненной жидкости.',
        'Динамометр: $P = mg - F_A$ — чем сильнее выталкивает жидкость, тем меньше показание.',
      ],
      params: { d: 3, ro: 1000, ...ON },
    },
  ],
  quiz: [
    {
      q: 'Куб полностью погрузили в воду. Что случится с показанием динамометра?',
      options: ['Увеличится', 'Уменьшится', 'Не изменится'],
      correct: 1,
      why: 'Появляется выталкивающая сила вверх, она «помогает» поднимать тело. На пружину действует меньшая сила.',
    },
    {
      q: 'Тот же куб погружают в более плотный раствор. Как изменится $F_A$?',
      options: ['Уменьшится', 'Увеличится', 'Останется прежней'],
      correct: 1,
      why: 'В формуле $F_A = \\rho g V$ при том же объёме $V$ больше плотность $\\rho$ — больше выталкивающая сила.',
    },
    {
      q: 'Объём погружённой части вдвое больше. Как изменится $F_A$?',
      options: ['Вдвое больше', 'Вдвое меньше', 'Не изменится'],
      correct: 0,
      why: '$F_A$ прямо пропорциональна объёму $V$ в жидкости: больше объём — сильнее выталкивает.',
    },
  ],
  controls: [
    { key: 'd', label: 'Глубина погружения', min: 0, max: 5, step: 0.1, unit: 'см', digits: 1 },
    { key: 'ro', label: 'Плотность жидкости ρ', min: 800, max: 1200, step: 50, unit: 'кг/м³', digits: 0 },
  ],
  Scene,
};