import { Arrow, C, fadeIn, num, Readout, Stage } from '../../kit';
import { MathText } from '../../math';
import type { Explainer, SceneProps } from '../../types';
import { Txt } from './common';

const CX = 218;
const CY = 150;
const PX_PER_CM = 18;
const PX_PER_MM = 22;
const PLATE = 6;
const BAT_X = 42;
const U_VOLT = 12;

function Scene({ params, t, beat }: SceneProps) {
  const { a, d, eps, source, field, dielectric, eq } = params;
  const free = beat === null;
  const len = a * PX_PER_CM;
  const gap = d * PX_PER_MM;
  const xl = CX - len / 2;
  const xr = CX + len / 2;
  const yt = CY - gap / 2;
  const yb = CY + gap / 2;

  const aSource = free || source > 0 ? (free ? 1 : fadeIn(t, 0, 0.5)) : 0;
  const aField = free || field > 0 ? (free ? 1 : fadeIn(t, 0, 0.5)) : 0;
  const aDielectric = (free || dielectric > 0) && eps > 1 ? (free ? 1 : fadeIn(t, 0, 0.5)) : 0;
  const showEq = free || eq > 0;

  const spacing = Math.max(10, 22 * Math.sqrt(d / (2 * eps)));
  const n = Math.floor((len - 12) / spacing) + 1;
  const x0 = CX - ((n - 1) * spacing) / 2;
  const marks = Array.from({ length: n }, (_, i) => x0 + i * spacing);

  const fieldXs = [0.1, 0.28, 0.46, 0.64].map((f) => xl + f * len);

  const Cp = 0.8854 * ((eps * a * a) / d);
  const q = Cp * U_VOLT;
  const qText = q >= 1000 ? `${num(q / 1000, 2)} нКл` : `${num(q, 0)} пКл`;

  return (
    <Stage label="Плоский конденсатор">
      {showEq && <MathText halo x={14} y={26} size={15} tex={"C = \\dfrac{\\varepsilon \\varepsilon_0 S}{d}"} />}
      {eps > 1 && (
        <MathText x={346} y={26} size={15} anchor="end" color={C.volt} tex={`\\varepsilon = ${num(eps, 1)}`} />
      )}

      {aDielectric > 0 && <rect x={xl} y={yt} width={len} height={gap} fill={C.water} opacity={0.7 * aDielectric} />}

      {aSource > 0 && (
        <g opacity={aSource}>
          <g fill="none" stroke={C.ink} strokeWidth={2.5} strokeLinecap="round" strokeLinejoin="round">
            <path d={`M${xl} ${yt - PLATE / 2} H${BAT_X} V143`} />
            <path d={`M${xl} ${yb + PLATE / 2} H${BAT_X} V157`} />
          </g>
          <line x1={BAT_X - 13} y1={143} x2={BAT_X + 13} y2={143} stroke={C.ink} strokeWidth={3.5} strokeLinecap="round" />
          <line x1={BAT_X - 7} y1={157} x2={BAT_X + 7} y2={157} stroke={C.ink} strokeWidth={6} strokeLinecap="round" />
          <Txt x={BAT_X + 20} y={154} size={13}>
            U = {U_VOLT} В
          </Txt>
        </g>
      )}

      <rect x={xl} y={yt - PLATE} width={len} height={PLATE} rx={2} fill={C.ink2} stroke={C.ink} strokeWidth={1.5} />
      <rect x={xl} y={yb} width={len} height={PLATE} rx={2} fill={C.ink2} stroke={C.ink} strokeWidth={1.5} />

      {aSource > 0 && (
        <g opacity={aSource}>
          {marks.map((x) => (
            <g key={x}>
              <circle cx={x} cy={yt - PLATE / 2} r={4.6} fill={C.spark} stroke={C.paper} strokeWidth={1.2} />
              <path d={`M${x - 2.4} ${yt - PLATE / 2} h4.8 M${x} ${yt - PLATE / 2 - 2.4} v4.8`} stroke="#fff" strokeWidth={1.6} strokeLinecap="round" />
              <circle cx={x} cy={yb + PLATE / 2} r={4.6} fill={C.volt} stroke={C.paper} strokeWidth={1.2} />
              <path d={`M${x - 2.4} ${yb + PLATE / 2} h4.8`} stroke="#fff" strokeWidth={1.6} strokeLinecap="round" />
            </g>
          ))}
          <MathText x={xl - 6} y={yt - 12} anchor="end" color={C.spark} tex="+q" />
          <MathText x={xl - 6} y={yb + 22} anchor="end" color={C.volt} tex="-q" />
        </g>
      )}

      {aField > 0 && (
        <g opacity={aField}>
          {fieldXs.map((x) => (
            <Arrow key={x} x1={x} y1={yt + 2} x2={x} y2={yb - 2} color={C.ok} width={2.5} />
          ))}
          <MathText x={xl + 0.82 * len} y={CY + 5} anchor="middle" color={C.ok} tex="E" />
        </g>
      )}

      <g stroke={C.ink2} strokeWidth={2} strokeLinecap="round">
        <line x1={xr + 16} y1={yt} x2={xr + 16} y2={yb} />
        <line x1={xr + 11} y1={yt} x2={xr + 21} y2={yt} />
        <line x1={xr + 11} y1={yb} x2={xr + 21} y2={yb} />
        <line x1={xl} y1={yb + PLATE + 24} x2={xr} y2={yb + PLATE + 24} />
        <line x1={xl} y1={yb + PLATE + 19} x2={xl} y2={yb + PLATE + 29} />
        <line x1={xr} y1={yb + PLATE + 19} x2={xr} y2={yb + PLATE + 29} />
      </g>
      <MathText x={xr + 27} y={CY + 5} color={C.ink2} tex="d" />
      <MathText x={CX} y={yb + PLATE + 44} anchor="middle" color={C.ink2} tex="a\\ (S = a^2)" />

      {showEq && (
        <g opacity={free ? 1 : fadeIn(t, 0.2, 0.5)}>
          <MathText x={CX} y={236} anchor="middle" size={18} color={C.ok} tex="C = q/U" />
        </g>
      )}

      {free && (
        <>
          <Readout x={14} y={254}>
            C = {num(Cp, Cp < 10 ? 1 : 0)} пФ
          </Readout>
          <Readout x={14} y={272} color={C.ink2}>
            q = CU = {qText}
          </Readout>
          <Readout x={14} y={290} color={C.ok}>
            E = U/d = {num(U_VOLT / d, 1)} кВ/м
          </Readout>
        </>
      )}
    </Stage>
  );
}

const ON = { source: 1, field: 1, dielectric: 1, eq: 1 };

export const capacitor: Explainer = {
  id: 'x-capacitor',
  grade: 'X',
  theme: 3,
  title: 'Электроемкость плоского конденсатора',
  initial: { a: 6, d: 3, eps: 1, ...ON },
  glossary: {
    U: { name: 'напряжение между обкладками', unit: 'В' },
    a: { name: 'сторона квадратной обкладки', unit: 'м' },
    S: { name: 'площадь обкладки', unit: 'м²' },
    q: { name: 'заряд на обкладке', unit: 'Кл' },
    E: { name: 'напряжённость поля между пластинами', unit: 'В/м' },
  },
  beats: [
    {
      chapter: 'явление',
      caption: 'Две близкие проводящие пластины — плоский конденсатор. Он может накапливать электрический заряд.',
      params: { a: 6, d: 3, eps: 1, source: 0, field: 0, dielectric: 0, eq: 0 },
    },
    {
      chapter: 'явление',
      caption: 'Подключаем батарейку: на одной пластине +q, на другой столько же −q. Между ними рождается поле.',
      params: { a: 6, d: 3, eps: 1, source: 1, field: 0, dielectric: 0, eq: 0 },
    },
    {
      chapter: 'просто',
      caption: 'Стрелки поля E идут от плюса к минусу. При том же напряжении чем ближе пластины — тем больше заряд.',
      params: { a: 6, d: 1.5, eps: 1, source: 1, field: 1, dielectric: 0, eq: 0 },
    },
    {
      chapter: 'просто',
      caption: 'Больше площадь пластин — больше места для заряда и больше ёмкость, как шире миска для воды.',
      params: { a: 9, d: 1.5, eps: 1, source: 1, field: 1, dielectric: 0, eq: 0 },
    },
    {
      chapter: 'просто',
      caption: 'Вставили диэлектрик с ε > 1 — поле ослабляет среда, и при том же U на пластинах оказывается больше заряда.',
      params: { a: 9, d: 1.5, eps: 3, source: 1, field: 1, dielectric: 1, eq: 0 },
    },
    {
      chapter: 'формула',
      kind: 'formula',
      caption: 'Ёмкость плоского конденсатора зависит от площади, расстояния и диэлектрика.',
      formula: 'C = \\dfrac{\\varepsilon \\varepsilon_0 S}{d}',
      hl: ['C', 'ε', 'ε_0', 'S', 'd'],
      params: { a: 9, d: 1.5, eps: 3, ...ON },
    },
    {
      chapter: 'формула',
      kind: 'formula',
      caption: 'Ёмкость — это отношение заряда обкладки к напряжению между ними.',
      formula: 'C = \\dfrac{q}{U}',
      hl: ['C', 'q', 'U'],
      params: { a: 9, d: 1.5, eps: 3, ...ON },
    },
    {
      chapter: 'пример',
      kind: 'example',
      caption: 'Площадь пластин 100 см², расстояние 2 мм, воздух (ε = 1). Найдём ёмкость.',
      given: ['S = 100\\ \\text{см}^2 = 10^{-2}\\ \\text{м}^2', 'd = 2\\ \\text{мм} = 2 \\cdot 10^{-3}\\ \\text{м}', '\\varepsilon = 1', '\\varepsilon_0 = 8{,}85 \\cdot 10^{-12}\\ \\text{Ф/м}'],
      steps: [
        'C = \\varepsilon \\varepsilon_0 S / d',
        'C = 8{,}85 \\cdot 10^{-12} \\cdot 10^{-2} / (2 \\cdot 10^{-3})',
        'C \\approx 4{,}4 \\cdot 10^{-11}\\ \\text{Ф} = 44\\ \\text{пФ}',
      ],
      params: { a: 10, d: 2, eps: 1, ...ON },
    },
    {
      chapter: 'главное',
      kind: 'summary',
      caption: 'Конденсатор — главное.',
      points: [
        'Конденсатор накапливает противоположные заряды на обкладках при напряжении U.',
        '$C = \\varepsilon \\varepsilon_0 S / d$ — ёмкость растёт с площадью и ε, падает с d.',
        'Определение: $C = q/U$; единица — фарад (Ф).',
        'Между пластинами однородное поле $E = U/d$ (от «+» к «−»).',
      ],
      params: { a: 9, d: 1.5, eps: 3, ...ON },
    },
  ],
  quiz: [
    {
      q: 'Расстояние между пластинами уменьшили вдвое, остальное то же. Ёмкость…',
      options: ['Уменьшится вдвое', 'Увеличится вдвое', 'Не изменится'],
      correct: 1,
      why: 'В $C = \\varepsilon \\varepsilon_0 S/d$ расстояние $d$ в знаменателе: меньше $d$ — больше $C$.',
    },
    {
      q: 'Между пластинами вставили диэлектрик с ε = 4. Ёмкость при том же размере…',
      options: ['В 4 раза больше', 'В 4 раза меньше', 'Не изменится'],
      correct: 0,
      why: 'В формуле $C = \\varepsilon \\varepsilon_0 S/d$ ёмкость прямо пропорциональна $\\varepsilon$.',
    },
    {
      q: 'Ёмкость 50 пФ, напряжение 10 В. Заряд на обкладке q = ?',
      options: ['500 пКл', '5 нКл', '0,5 нКл'],
      correct: 2,
      why: '$q = CU = 50 \\cdot 10^{-12} \\cdot 10 = 5 \\cdot 10^{-10}$ Кл $= 0{,}5$ нКл.',
    },
  ],
  controls: [
    { key: 'a', label: 'Сторона пластины $a$', min: 4, max: 10, step: 0.5, unit: 'см', digits: 1 },
    { key: 'd', label: 'Расстояние $d$', min: 1, max: 5, step: 0.5, unit: 'мм', digits: 1 },
    { key: 'eps', label: 'Диэлектрическая проницаемость $\\varepsilon$', min: 1, max: 4, step: 0.5, digits: 1 },
  ],
  Scene,
};