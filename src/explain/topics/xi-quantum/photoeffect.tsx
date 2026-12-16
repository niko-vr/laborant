import { Arrow, C, fadeIn, num, Readout, Stage } from '../../kit';
import { MathText } from '../../math';
import type { Explainer, SceneProps } from '../../types';
import { H_EV_PER_1E14, hash01, lambdaNm, wavelengthColor } from './util';

const A_OUT = 2.3;
const NU0 = A_OUT / H_EV_PER_1E14;
const PLATE_Y = 228;
const BEAM_ANGLE = (22 * Math.PI) / 180;
const DIR = { x: Math.sin(BEAM_ANGLE), y: Math.cos(BEAM_ANGLE) };
const LEN = 215;
const SPEED = 150;
const FLIGHT = LEN / SPEED;
const PERIOD = 3.2;
const LAND_MIN = 90;
const LAND_SPAN = 140;
const E_MAX = 12 * H_EV_PER_1E14 - A_OUT;
const BAR_X = 304;
const BAR_BASE = 172;
const BAR_SCALE = 20;

function photonPath(hx: number, hy: number, nu: number) {
  const len = 32;
  const cycles = Math.max(1.2, Math.min(4, nu / 3));
  const nx = -DIR.y;
  const ny = DIR.x;
  const pts: string[] = [];
  for (let k = 0; k <= 18; k += 1) {
    const s = k / 18;
    const v = 4.2 * Math.sin(Math.PI * s) * Math.sin(2 * Math.PI * cycles * s);
    const px = hx - DIR.x * len * (1 - s) + nx * v;
    const py = hy - DIR.y * len * (1 - s) + ny * v;
    pts.push(`${px.toFixed(1)},${py.toFixed(1)}`);
  }
  return pts.join(' ');
}

function Scene({ params, t, beat }: SceneProps) {
  const { nu, I, panel, eq, arrow } = params;
  const free = beat === null;
  const photonE = nu * H_EV_PER_1E14;
  const ek = Math.max(0, photonE - A_OUT);
  const emits = photonE >= A_OUT;
  const lam = lambdaNm(nu);
  const color = wavelengthColor(lam);
  const vPx = 125 * Math.sqrt(ek / E_MAX);
  const life = vPx > 0 ? Math.min(1.9, 120 / vPx) : 0;
  const lanes = Math.round(I * 4);

  const photons: JSX.Element[] = [];
  const electrons: JSX.Element[] = [];
  const splashes: JSX.Element[] = [];
  let tagged: { x: number; y: number; ux: number; uy: number } | null = null;

  for (let k = 0; k < lanes; k += 1) {
    const clock = t + 6 + (k * PERIOD) / lanes;
    const c = Math.floor(clock / PERIOD);
    const age = clock - c * PERIOD;
    const landX = LAND_MIN + LAND_SPAN * hash01(k * 131 + c * 977 + 7);
    if (age < FLIGHT) {
      const hx = landX - DIR.x * (LEN - SPEED * age);
      const hy = PLATE_Y - DIR.y * (LEN - SPEED * age);
      photons.push(
        <polyline
          key={`p${k}`}
          points={photonPath(hx, hy, nu)}
          fill="none"
          stroke={color}
          strokeWidth={2.8}
          strokeLinecap="round"
          strokeLinejoin="round"
          opacity={Math.min(1, age / 0.2)}
        />,
      );
      continue;
    }
    const after = age - FLIGHT;
    if (!emits) {
      if (after < 0.4) {
        splashes.push(<circle key={`s${k}`} cx={landX} cy={PLATE_Y} r={3 + 14 * after} fill="none" stroke={C.muted} strokeWidth={2} opacity={1 - after / 0.4} />);
      }
      continue;
    }
    if (after < life) {
      const alpha = (hash01(k * 17 + c * 31 + 3) - 0.5) * 2 * ((25 * Math.PI) / 180);
      const ux = Math.sin(alpha);
      const uy = -Math.cos(alpha);
      const ex = landX + ux * vPx * after;
      const ey = PLATE_Y - 6 + uy * vPx * after;
      const fade = 1 - Math.pow(after / life, 3);
      electrons.push(
        <g key={`e${k}`} opacity={fade}>
          <circle cx={ex} cy={ey} r={5.5} fill={C.volt} stroke={C.ink} strokeWidth={1.5} />
          <line x1={ex - 2.6} x2={ex + 2.6} y1={ey} y2={ey} stroke={C.paper} strokeWidth={1.8} strokeLinecap="round" />
        </g>,
      );
      if (k === 0) tagged = { x: ex, y: ey, ux, uy };
      if (after < 0.25) {
        splashes.push(<circle key={`f${k}`} cx={landX} cy={PLATE_Y} r={4 + 22 * after} fill="none" stroke={color} strokeWidth={2} opacity={1 - after / 0.25} />);
      }
    }
  }

  const showPanel = free || panel > 0;
  const panelA = free ? 1 : fadeIn(t, 0, 0.6);
  const formulaOn = free || eq > 0;
  const arrowOn = free || arrow > 0;

  const barTop = BAR_BASE - photonE * BAR_SCALE;
  const aY = BAR_BASE - A_OUT * BAR_SCALE;
  const split = BAR_BASE - Math.min(photonE, A_OUT) * BAR_SCALE;
  const beamLeft = LAND_MIN;
  const beamRight = LAND_MIN + LAND_SPAN;

  return (
    <Stage label="Фотоны выбивают электроны из металла">
      <polygon
        points={`${beamLeft - DIR.x * LEN},${PLATE_Y - DIR.y * LEN} ${beamRight - DIR.x * LEN},${PLATE_Y - DIR.y * LEN} ${beamRight},${PLATE_Y} ${beamLeft},${PLATE_Y}`}
        fill={color}
        opacity={0.1}
      />
      <rect x={28} y={PLATE_Y} width={304} height={24} rx={6} fill={C.table} stroke={C.ink} strokeWidth={2.5} />
      <MathText x={180} y={PLATE_Y + 17} anchor="middle" size={13} color={C.ink2} tex={`калий · A_{вых} = ${num(A_OUT)}\\ эВ`} />

      {photons}
      {splashes}
      {electrons}

      {arrowOn && emits && tagged && (
        <g opacity={fadeIn(t, 0.1)}>
          <Arrow
            x1={tagged.x + tagged.ux * 7}
            y1={tagged.y + tagged.uy * 7}
            x2={tagged.x + tagged.ux * (14 + vPx * 0.3)}
            y2={tagged.y + tagged.uy * (14 + vPx * 0.3)}
            color={C.spark}
            label="v"
            dx={6}
            dy={-2}
          />
        </g>
      )}

      {showPanel && (
        <g opacity={panelA}>
          <rect x={BAR_X} y={split} width={26} height={BAR_BASE - split} fill={C.line} stroke={C.ink} strokeWidth={2} />
          {emits && <rect x={BAR_X} y={barTop} width={26} height={split - barTop} fill={C.volt} stroke={C.ink} strokeWidth={2} />}
          <line x1={BAR_X - 8} x2={BAR_X + 34} y1={aY} y2={aY} stroke={C.spark} strokeWidth={2} strokeDasharray="4 3" strokeLinecap="round" />
          <MathText x={BAR_X + 13} y={Math.min(barTop, aY) - 8} anchor="middle" size={14} tex={"h\\nu"} />
          <MathText x={BAR_X - 10} y={aY + 16} anchor="end" size={13} color={C.spark} tex="A_{вых}" />
          {emits && ek > 0.25 && <MathText x={BAR_X - 10} y={(barTop + split) / 2 + 5} anchor="end" size={13} color={C.volt} tex="E_к" />}
          <line x1={BAR_X - 6} x2={BAR_X + 32} y1={BAR_BASE} y2={BAR_BASE} stroke={C.ink2} strokeWidth={1.5} />
        </g>
      )}

      {formulaOn && (
        <g opacity={free ? 1 : fadeIn(t, 0, 0.6)}>
          <MathText halo x={14} y={26} size={16} tex={"h\\nu = A_{вых} + E_к"} />
        </g>
      )}

      {free && (
        <>
          <MathText x={14} y={276} tex={`h\\nu = ${num(photonE, 2)}\\ эВ`} />
          <MathText x={190} y={276} color={emits ? C.volt : C.ink2} tex={`E_к = ${num(ek, 2)}\\ эВ`} />
          <Readout x={14} y={296} color={C.ink2}>
            λ = {num(lam, 0)} нм{lam < 380 ? ' (УФ)' : lam > 750 ? ' (ИК)' : ''}
          </Readout>
          <MathText x={190} y={296} color={C.ink2} tex={`\\nu_0 = ${num(NU0, 1)} \\cdot 10^{14}\\ Гц`} />
        </>
      )}
    </Stage>
  );
}

const ON = { panel: 1, eq: 1, arrow: 1 };

export const photoeffect: Explainer = {
  id: 'xi-photoeffect',
  grade: 'XI',
  theme: 5,
  title: 'Уравнение Эйнштейна для фотоэффекта',
  initial: { nu: 7.5, I: 3, ...ON },
  glossary: {
    h: { name: 'постоянная Планка ≈ 6,63·10⁻³⁴ Дж·с = 4,14·10⁻¹⁵ эВ·с' },
    E: { name: 'энергия одного фотона', unit: 'Дж (эВ)' },
    m: { name: 'масса электрона', unit: 'кг' },
    v: { name: 'скорость вылетевшего электрона', unit: 'м/с' },
    E_к: { name: 'кинетическая энергия вылетевшего электрона', unit: 'Дж (эВ)' },
  },
  beats: [
    {
      chapter: 'явление',
      caption: 'Посветим на металл ультрафиолетом — из него начинают вылетать электроны. Это фотоэффект.',
      params: { nu: 11, I: 3, panel: 0, eq: 0, arrow: 0 },
    },
    {
      chapter: 'явление',
      caption: 'А красный свет электронов не выбивает. Даже если сделать его очень ярким.',
      params: { nu: 4.2, I: 8, panel: 0, eq: 0, arrow: 0 },
    },
    {
      chapter: 'просто',
      caption: 'Свет приходит порциями — фотонами. Один фотон отдаёт всю свою энергию одному электрону.',
      params: { nu: 7.5, I: 3, panel: 1, eq: 0, arrow: 0 },
    },
    {
      chapter: 'просто',
      caption: 'Чтобы вырваться из металла, электрону нужно заплатить энергией — это работа выхода. Остаток он уносит с собой.',
      params: { nu: 7.5, I: 3, panel: 1, eq: 0, arrow: 1 },
    },
    {
      chapter: 'просто',
      caption: 'Красному фотону не хватает энергии на эту плату. Ярче — значит больше фотонов, но каждый всё так же слаб.',
      params: { nu: 4.2, I: 8, panel: 1, eq: 0, arrow: 0 },
    },
    {
      chapter: 'формула',
      kind: 'formula',
      caption: 'Энергия фотона зависит только от частоты света: выше частота — больше энергия.',
      formula: 'E = h\\nu',
      hl: ['E', 'h', 'ν'],
      params: { nu: 9, I: 3, ...ON },
    },
    {
      chapter: 'формула',
      kind: 'formula',
      caption: 'Энергия фотона идёт на работу выхода, а остаток — в энергию движения электрона. Это уравнение Эйнштейна.',
      formula: 'h\\nu = A_{вых} + \\frac{mv^2}{2}',
      hl: ['A_вых', 'm', 'v'],
      params: { nu: 9, I: 3, ...ON },
    },
    {
      chapter: 'формула',
      kind: 'formula',
      caption: 'Самая маленькая частота, при которой фотоэффект ещё есть, называется красной границей.',
      formula: '\\nu_0 = \\frac{A_{вых}}{h}',
      hl: ['ν_0'],
      params: { nu: 5.6, I: 3, ...ON },
    },
    {
      chapter: 'пример',
      kind: 'example',
      caption: 'Калий освещают фиолетовым светом. Найдём энергию вылетевших электронов.',
      given: ['\\nu = 7{,}5 \\cdot 10^{14}\\ Гц', 'A_{вых} = 2{,}3\\ эВ', 'h = 4{,}14 \\cdot 10^{-15}\\ эВ \\cdot с'],
      steps: [
        'E_к = h\\nu - A_{вых}',
        'h\\nu = 4{,}14 \\cdot 10^{-15} \\cdot 7{,}5 \\cdot 10^{14} \\approx 3{,}1\\ эВ',
        'E_к = 3{,}1 - 2{,}3 = 0{,}8\\ эВ',
      ],
      params: { nu: 7.5, I: 3, ...ON },
    },
    {
      chapter: 'главное',
      kind: 'summary',
      caption: 'Запомни главное о фотоэффекте.',
      points: [
        'Свет отдаёт энергию порциями — фотонами, $E = h\\nu$.',
        'Фотоэффект есть, только если $h\\nu \\ge A_{вых}$, то есть $\\nu \\ge \\nu_0$. Яркость тут не помогает.',
        'Частота света задаёт энергию электронов, а яркость — их число.',
        'Уравнение Эйнштейна: $h\\nu = A_{вых} + \\frac{mv^2}{2}$.',
      ],
      params: { nu: 11, I: 6, ...ON },
    },
  ],
  quiz: [
    {
      q: 'Красный свет не вызывает фотоэффект у металла. Что поможет?',
      options: ['Сделать свет ярче', 'Взять свет большей частоты, например фиолетовый', 'Светить дольше'],
      correct: 1,
      why: 'Энергия одного фотона $h\\nu$ зависит только от частоты. Яркость меняет число фотонов, а не энергию каждого.',
    },
    {
      q: 'Яркость света увеличили вдвое, частота та же. Что изменится?',
      options: ['Электроны полетят быстрее', 'Электронов станет больше', 'Ничего не изменится'],
      correct: 1,
      why: 'Фотонов стало вдвое больше — и выбитых электронов тоже. Энергия каждого электрона прежняя: $E_к = h\\nu - A_{вых}$.',
    },
    {
      q: 'Энергия фотона 3,1 эВ, работа выхода 2,3 эВ. Какая кинетическая энергия у электрона?',
      options: ['5,4 эВ', '0,8 эВ', '2,3 эВ'],
      correct: 1,
      why: '$E_к = h\\nu - A_{вых} = 3{,}1 - 2{,}3 = 0{,}8$ эВ.',
    },
  ],
  controls: [
    { key: 'nu', label: 'Частота света $\\nu$', min: 3, max: 12, step: 0.1, unit: '·10¹⁴ Гц', digits: 1 },
    { key: 'I', label: 'Яркость (интенсивность) света', min: 1, max: 8, step: 1, unit: 'отн. ед.', digits: 0 },
  ],
  Scene,
};
