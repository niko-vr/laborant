import { Arrow, C, fadeIn, Label, num, Stage } from '../../kit';
import { MathText } from '../../math';
import type { Explainer, SceneProps } from '../../types';

const PX = 4;
const PERIOD = 5;
const ROCKET_X = 228;
const ROCKET_Y = 150;
const NOZZLE_X = ROCKET_X - 40;
const TRACK_Y = 236;
const P_SCALE = 1.5;
const P_ORIGIN = 190;
const P_Y = 76;
const RATE_PER_KG = 40;
const WINDOW = 1.6;

const ON = { momentum: 1, law: 1 };

function kin(M0: number, u: number, mu: number) {
  const a = mu / M0;
  const v = (tau: number) => -u * Math.log(1 - a * tau);
  const x = (tau: number) => {
    const s = a * tau;
    return (u / a) * ((1 - s) * Math.log(1 - s) + s);
  };
  return { v, x };
}

function Rocket({ mass, flame }: { mass: number; flame: number }) {
  const x = ROCKET_X;
  const y = ROCKET_Y;
  return (
    <g>
      <path
        d={`M${NOZZLE_X + 2} ${y - 7} L${NOZZLE_X - 4 - flame} ${y} L${NOZZLE_X + 2} ${y + 7} Z`}
        fill={C.lamp}
        stroke={C.spark}
        strokeWidth={2.5}
        strokeLinejoin="round"
      />
      <path d={`M${x - 20} ${y - 15} L${x - 36} ${y - 32} L${x - 6} ${y - 15} Z`} fill={C.spark} stroke={C.ink} strokeWidth={2.5} strokeLinejoin="round" />
      <path d={`M${x - 20} ${y + 15} L${x - 36} ${y + 32} L${x - 6} ${y + 15} Z`} fill={C.spark} stroke={C.ink} strokeWidth={2.5} strokeLinejoin="round" />
      <rect x={NOZZLE_X - 3} y={y - 9} width={8} height={18} rx={2} fill={C.ink2} stroke={C.ink} strokeWidth={2} />
      <path
        d={`M${NOZZLE_X + 4} ${y - 16} H${x + 20} Q${x + 46} ${y - 14} ${x + 52} ${y} Q${x + 46} ${y + 14} ${x + 20} ${y + 16} H${NOZZLE_X + 4} Z`}
        fill={C.table}
        stroke={C.ink}
        strokeWidth={2.5}
        strokeLinejoin="round"
      />
      <circle cx={x + 28} cy={y} r={6.5} fill={C.water} stroke={C.ink} strokeWidth={2} />
      <Label x={x - 12} y={y + 5} anchor="middle" size={12} color={C.ink2}>
        {num(mass, 1)} кг
      </Label>
    </g>
  );
}

function Scene({ params, t, beat }: SceneProps) {
  const { M0, u, mu, momentum, law } = params;
  const free = beat === null;
  const tau = t % PERIOD;
  const { v, x } = kin(M0, u, mu);
  const mass = M0 - mu * tau;
  const vNow = v(tau);
  const xNow = x(tau);
  const pRocket = mass * vNow;
  const edge = Math.min(1, tau / 0.25, (PERIOD - tau) / 0.25);

  const n = RATE_PER_KG * mu;
  const parcels: { px: number; py: number; o: number; k: number }[] = [];
  const kMin = Math.max(0, Math.ceil(n * (tau - WINDOW)));
  const kMax = Math.floor(n * tau);
  for (let k = kMin; k <= kMax; k += 1) {
    const tk = k / n;
    const age = tau - tk;
    const rel = PX * (x(tk) - xNow + (v(tk) - u) * age);
    const hash = Math.sin(k * 127.1 + 311.7) * 43758.5453;
    const spread = 10 * (2 * (hash - Math.floor(hash)) - 1) * Math.min(1, age * 1.6);
    parcels.push({ px: NOZZLE_X + rel - 6, py: ROCKET_Y + spread, o: Math.max(0, 1 - age / WINDOW), k });
  }

  const aMomentum = free || momentum > 0 ? (free ? 1 : fadeIn(t)) : 0;
  const aLaw = free || law > 0;
  const flame = 20 + 5 * Math.sin(tau * 34) + 8 * mu * 10;

  return (
    <Stage label="Ракета выбрасывает газ и разгоняется">
      <line
        x1={0}
        y1={TRACK_Y}
        x2={360}
        y2={TRACK_Y}
        stroke={C.line}
        strokeWidth={4}
        strokeLinecap="butt"
        strokeDasharray="16 28"
        strokeDashoffset={(xNow * PX) % 44}
      />
      <g opacity={edge}>
        {parcels.map((p) =>
          p.px > 4 ? <circle key={p.k} cx={p.px} cy={p.py} r={3.4} fill={C.lamp} stroke={C.spark} strokeWidth={1.6} opacity={p.o} /> : null,
        )}
        <Rocket mass={mass} flame={flame} />
      </g>

      {aMomentum > 0 && (
        <g opacity={aMomentum}>
          <Arrow x1={P_ORIGIN} y1={P_Y} x2={P_ORIGIN + pRocket * P_SCALE} y2={P_Y} color={C.volt} width={4} />
          <Arrow x1={P_ORIGIN} y1={P_Y} x2={P_ORIGIN - pRocket * P_SCALE} y2={P_Y} color={C.spark} width={4} />
          <line x1={P_ORIGIN} y1={P_Y - 9} x2={P_ORIGIN} y2={P_Y + 9} stroke={C.ink} strokeWidth={2.5} strokeLinecap="round" />
          <MathText x={P_ORIGIN + pRocket * P_SCALE + 8} y={P_Y + 5} color={C.volt} size={15} tex="p_1" />
          <MathText x={P_ORIGIN - pRocket * P_SCALE - 8} y={P_Y + 5} color={C.spark} size={15} anchor="end" tex="p_2" />
        </g>
      )}

      {aLaw && <MathText halo x={14} y={28} size={15} tex="p_1 + p_2 = 0" />}
      {!aLaw && aMomentum > 0 && <MathText halo x={14} y={28} size={15} tex="p = m v" />}
      <MathText x={346} y={28} size={14} color={C.ink2} anchor="end" tex={`v = ${num(vNow, 1)}\\ м/с`} />
      {free && (
        <>
          <MathText x={346} y={48} size={14} color={C.ink2} anchor="end" tex={`p_1 = ${num(pRocket, 0)}\\ кг \\cdot м/с`} />
          <Label x={14} y={288} size={13} color={C.ink2}>
            u — скорость газа относительно ракеты
          </Label>
        </>
      )}
    </Stage>
  );
}

export const reactive: Explainer = {
  id: 'ix-reactive',
  grade: 'IX',
  theme: 4,
  title: 'Реактивное движение',
  initial: { M0: 5, u: 40, mu: 0.3, ...ON },
  glossary: {
    M0: { name: 'начальная масса ракеты с топливом', unit: 'кг' },
    u: { name: 'скорость выбрасываемого газа относительно ракеты', unit: 'м/с' },
    μ: { name: 'расход массы газа в секунду', unit: 'кг/с' },
    p_1: { name: 'импульс ракеты', unit: 'кг·м/с' },
    p_2: { name: 'импульс выброшенного газа', unit: 'кг·м/с' },
  },
  beats: [
    {
      chapter: 'явление',
      caption: 'Ракета выбрасывает горячий газ назад и сама ускоряется вперёд. Опора — только на свой выхлоп.',
      params: { M0: 5, u: 40, mu: 0.3, momentum: 0, law: 0 },
    },
    {
      chapter: 'явление',
      caption: 'Чем быстрее вылетает газ и чем больше его расход, тем сильнее ракета разгоняется.',
      params: { M0: 5, u: 55, mu: 0.45, momentum: 0, law: 0 },
    },
    {
      chapter: 'просто',
      caption: 'Газ уносит импульс назад — как выстрел из рогатки: камень летит вперёд, рогатка отскакивает назад.',
      params: { M0: 5, u: 40, mu: 0.3, momentum: 1, law: 0 },
    },
    {
      chapter: 'просто',
      caption: 'Импульс ракеты вперёд и импульс газа назад в сумме дают ноль — система «ракета + газ» никуда не уносится.',
      params: { M0: 5, u: 40, mu: 0.3, momentum: 1, law: 1 },
    },
    {
      chapter: 'формула',
      kind: 'formula',
      caption: 'Импульс тела.',
      formula: 'p = m v',
      hl: ['p', 'm', 'v'],
      params: { M0: 5, u: 40, mu: 0.3, ...ON },
    },
    {
      chapter: 'формула',
      kind: 'formula',
      caption: 'Для системы ракета + выброшенный газ суммарный импульс не меняется. В покое было ноль — и остаётся.',
      formula: 'p_1 + p_2 = 0',
      hl: ['p_1', 'p_2'],
      params: { M0: 5, u: 40, mu: 0.3, ...ON },
    },
    {
      chapter: 'пример',
      kind: 'example',
      caption: 'Ракета массой 4 кг в покое выбросила 0,2 кг газа со скоростью 50 м/с назад. Найдём скорость ракеты.',
      given: ['M = 4\\ кг', '\\Delta m = 0{,}2\\ кг', 'u = 50\\ м/с', 'газ и ракета — одна система'],
      steps: [
        'p_2 = -\\Delta m \\cdot u = -0{,}2 \\cdot 50 = -10\\ кг \\cdot м/с',
        'p_1 + p_2 = 0,\\quad p_1 = 10\\ кг \\cdot м/с',
        'm = 4 - 0{,}2 = 3{,}8\\ кг',
        'v = \\frac{p_1}{m} = \\frac{10}{3{,}8} \\approx 2{,}6\\ м/с',
      ],
      params: { M0: 4, u: 50, mu: 0.2, ...ON },
    },
    {
      chapter: 'главное',
      kind: 'summary',
      caption: 'Реактивное движение.',
      points: [
        'Ракета толкает газ назад — газ толкает ракету вперёд.',
        'Импульс: $p = mv$.',
        'Суммарный импульс ракеты и газа сохраняется: $p_1 + p_2 = 0$.',
        'Быстрее газ и больше расход — сильнее ускорение.',
      ],
      params: { M0: 6, u: 50, mu: 0.4, ...ON },
    },
  ],
  quiz: [
    {
      q: 'Ракета в космосе выбросила газ назад. Куда поедет ракета?',
      options: ['Назад', 'Вперёд', 'Останется на месте'],
      correct: 1,
      why: 'Газ получил импульс назад, ракета — равный по величине вперёд. Так работает реактивное движение.',
    },
    {
      q: 'Скорость газа u выросла, расход тот же. Что с ускорением ракеты?',
      options: ['Уменьшится', 'Увеличится', 'Не изменится'],
      correct: 1,
      why: 'Газ уносит больший импульс за секунду — ракета должна получить больший импульс вперёд.',
    },
    {
      q: 'Почему $p_1 + p_2 = 0$ для ракеты и газа?',
      options: ['Потому что нет внешних сил', 'Потому что масса нулевая', 'Потому что скорость постоянна'],
      correct: 0,
      why: 'Сила выброса — внутренняя для системы. Внешних сил нет — суммарный импульс не меняется и остаётся нулевым.',
    },
  ],
  controls: [
    { key: 'u', label: 'Скорость газа u', min: 20, max: 60, step: 5, unit: 'м/с', digits: 0 },
    { key: 'mu', label: 'Расход газа μ', min: 0.1, max: 0.5, step: 0.05, unit: 'кг/с', digits: 2 },
    { key: 'M0', label: 'Начальная масса ракеты M', min: 3, max: 8, step: 0.5, unit: 'кг', digits: 1 },
  ],
  Scene,
};