import { Arrow, C, fadeIn, num, Stage } from '../../kit';
import { MathText } from '../../math';
import type { Explainer, SceneProps } from '../../types';
import { mod } from './util';

const SC = 13;
const OX = 178;
const MOVE = 14;
const RIVER_TOP = 132;
const RIVER_BOT = 214;

const ON = { motor: 1, flow: 1, sum: 1, eq: 1 };

function Boat({ x, y, dir }: { x: number; y: number; dir: number }) {
  return (
    <g transform={`translate(${x} ${y}) scale(${dir} 1)`}>
      <path d="M-34 -4 H32 L20 12 H-26 Z" fill={C.volt} stroke={C.ink} strokeWidth={2.4} strokeLinejoin="round" />
      <rect x={-16} y={-18} width={20} height={14} rx={3} fill={C.paper} stroke={C.ink} strokeWidth={2.2} />
      <rect x={-11} y={-14} width={9} height={6} rx={1.5} fill={C.water} />
    </g>
  );
}

function Row({
  y,
  from,
  val,
  color,
  tex,
  sub,
  opacity,
}: {
  y: number;
  from: number;
  val: number;
  color: string;
  tex: string;
  sub: string;
  opacity: number;
}) {
  return (
    <g opacity={opacity}>
      <MathText x={10} y={y + 5} size={15} color={color} tex={tex} />
      <text x={46} y={y + 5} fill={C.muted} fontSize={12} fontWeight={700} style={{ fontFamily: 'Nunito, system-ui' }}>
        {sub}
      </text>
      {Math.abs(val) > 0.05 ? (
        <Arrow x1={from} y1={y} x2={from + SC * val} y2={y} color={color} width={4} />
      ) : (
        <circle cx={from} cy={y} r={3.5} fill={color} />
      )}
    </g>
  );
}

function Scene({ params, t, beat }: SceneProps) {
  const { v1, v2, motor, flow, sum, eq } = params;
  const v = v1 + v2;
  const free = beat === null;
  const showMotor = free || motor > 0;
  const showFlow = free || flow > 0;
  const showSum = free || sum > 0;
  const showEq = free || eq > 0;
  const motorOp = showMotor ? (free ? 1 : fadeIn(t, 0.05)) : 0;
  const flowOp = showFlow ? (free ? 1 : fadeIn(t, 0.08)) : 0;
  const sumOp = showSum ? (free ? 1 : fadeIn(t, 0.16)) : 0;
  const tail = OX + SC * v1;

  const boatX = mod(80 + v * MOVE * t + 40, 460) - 50;
  const leafX = mod(60 + v2 * MOVE * t + 20, 420) - 30;
  const dashes = [
    { y: 150, off: 20 },
    { y: 170, off: 140 },
    { y: 190, off: 70 },
    { y: 206, off: 230 },
  ];

  const sign = (n: number) => (n < 0 ? num(n) : `+ ${num(n)}`);
  const eqTex = `v = ${num(v1)} ${sign(v2)} = ${num(v)}\\ м/с`;

  return (
    <Stage label="Лодка на реке: скорость относительно воды и берега">
      {showEq && (
        <g opacity={free ? 1 : fadeIn(t, 0.05)}>
          <MathText x={348} y={16} anchor="end" size={13} color={C.spark} tex={eqTex} />
        </g>
      )}
      <line x1={OX} y1={26} x2={OX} y2={104} stroke={C.line} strokeWidth={2} strokeDasharray="3 4" />
      <Row y={32} from={OX} val={v1} color={C.volt} tex="v_1" sub="к воде" opacity={motorOp} />
      <Row y={58} from={showMotor ? tail : OX} val={v2} color={C.ok} tex="v_2" sub="течение" opacity={flowOp} />
      {showSum && (
        <g opacity={sumOp}>
          <line x1={OX + SC * v} y1={62} x2={OX + SC * v} y2={78} stroke={C.muted} strokeWidth={1.5} strokeDasharray="3 3" />
          <Row y={84} from={OX} val={v} color={C.spark} tex="v" sub="к берегу" opacity={1} />
        </g>
      )}

      <clipPath id="ix-rel-river">
        <rect x={0} y={RIVER_TOP} width={360} height={RIVER_BOT - RIVER_TOP} />
      </clipPath>
      <rect x={0} y={108} width={360} height={RIVER_TOP - 108} fill={C.table} />
      <rect x={0} y={RIVER_TOP} width={360} height={RIVER_BOT - RIVER_TOP} fill={C.water} />
      <rect x={0} y={RIVER_BOT} width={360} height={80} fill={C.table} />
      <line x1={0} y1={RIVER_TOP} x2={360} y2={RIVER_TOP} stroke={C.ink2} strokeWidth={2} />
      <line x1={0} y1={RIVER_BOT} x2={360} y2={RIVER_BOT} stroke={C.ink2} strokeWidth={2} />

      <g clipPath="url(#ix-rel-river)">
        {dashes.map((d) => {
          const x = mod(d.off + v2 * MOVE * t, 420) - 40;
          return <line key={d.y} x1={x} y1={d.y} x2={x + 22} y2={d.y} stroke="#fff" strokeWidth={3} strokeLinecap="round" opacity={0.85} />;
        })}
        <g transform={`translate(${leafX} 196)`}>
          <ellipse cx={0} cy={0} rx={10} ry={5} fill={C.ok} stroke={C.ink} strokeWidth={2} />
          <line x1={-10} y1={0} x2={10} y2={0} stroke={C.ink} strokeWidth={1.5} />
        </g>
        <Boat x={boatX} y={168} dir={v1 < 0 ? -1 : 1} />
      </g>

      {[70, 150, 230, 310].map((x) => (
        <g key={x}>
          <line x1={x} y1={RIVER_BOT + 2} x2={x} y2={RIVER_BOT + 18} stroke={C.ink2} strokeWidth={3.5} strokeLinecap="round" />
          <circle cx={x} cy={RIVER_BOT + 2} r={3} fill={C.ink2} />
        </g>
      ))}
      <text x={12} y={RIVER_BOT + 32} fill={C.ink2} fontSize={12} fontWeight={700} style={{ fontFamily: 'Nunito, system-ui' }}>
        берег
      </text>
    </Stage>
  );
}

export const relativity: Explainer = {
  id: 'ix-relativity',
  grade: 'IX',
  theme: 1,
  title: 'Относительность движения',
  also: ['Система отсчета', 'Сложение скоростей'],
  initial: { v1: 3, v2: 2, ...ON },
  glossary: {
    v: { name: 'скорость лодки относительно берега', unit: 'м/с' },
    v_1: { name: 'скорость лодки относительно воды — что даёт мотор', unit: 'м/с' },
    v_2: { name: 'скорость течения относительно берега', unit: 'м/с' },
    v_по: { name: 'скорость относительно берега, когда лодка идёт по течению', unit: 'м/с' },
    v_пр: { name: 'скорость относительно берега, когда лодка идёт против течения', unit: 'м/с' },
    s: { name: 'путь лодки относительно берега', unit: 'м' },
    t: { name: 'время движения', unit: 'с' },
  },
  beats: [
    {
      chapter: 'явление',
      caption: 'Система отсчёта — тело, от которого меряем: берег или вода. Без неё скорость не назвать, у лодки их две.',
      params: { v1: 0, v2: 2, motor: 0, flow: 1, sum: 0, eq: 0 },
    },
    {
      chapter: 'явление',
      caption: 'Мотор выключен. Лодка плывёт вместе с водой, как лист: с берега видна скорость течения.',
      params: { v1: 0, v2: 2, motor: 0, flow: 1, sum: 1, eq: 0 },
    },
    {
      chapter: 'явление',
      caption: 'Включили мотор по течению. Лодка обгоняет лист: относительно берега она быстрее воды.',
      params: { v1: 3, v2: 2, motor: 1, flow: 1, sum: 0, eq: 0 },
    },
    {
      chapter: 'просто',
      caption: 'Мотор даёт скорость относительно воды. Течение добавляет свою. Для человека на берегу эти скорости складываются.',
      params: { v1: 3, v2: 2, motor: 1, flow: 1, sum: 1, eq: 0 },
    },
    {
      chapter: 'просто',
      caption: 'Развернули мотор против течения. Скорость относительно воды смотрит назад, и из береговой скорости она вычитается.',
      params: { v1: -3, v2: 2, motor: 1, flow: 1, sum: 1, eq: 0 },
    },
    {
      chapter: 'просто',
      caption: 'Если мотор ровно против течения и той же величины, относительно берега лодка стоит. Лист при этом уплывает.',
      params: { v1: -2, v2: 2, motor: 1, flow: 1, sum: 1, eq: 0 },
    },
    {
      chapter: 'формула',
      kind: 'formula',
      caption: 'Вдоль одной прямой скорости складываются. Плюс — по течению, минус — против течения.',
      formula: 'v = v_1 + v_2',
      hl: ['v', 'v_1', 'v_2'],
      params: { v1: 3, v2: 2, ...ON },
    },
    {
      chapter: 'формула',
      kind: 'formula',
      caption: 'Путь относительно берега считают по скорости относительно берега, а не по скорости одного только мотора.',
      formula: 's = v \\cdot t',
      hl: ['s', 'v', 't'],
      params: { v1: 3, v2: 2, ...ON },
    },
    {
      chapter: 'пример',
      kind: 'example',
      caption: 'Течение 2 м/с, скорость лодки относительно воды 4 м/с. Найдём скорость относительно берега по течению и путь за 10 с.',
      given: ['v_1 = 4\\ м/с', 'v_2 = 2\\ м/с', 't = 10\\ с'],
      steps: [
        'v_{по} = v_1 + v_2 = 4 + 2 = 6\\ м/с',
        's = v_{по} \\cdot t = 6 \\cdot 10 = 60\\ м',
        'v_{пр} = v_1 - v_2 = 4 - 2 = 2\\ м/с',
      ],
      params: { v1: 4, v2: 2, ...ON },
    },
    {
      chapter: 'главное',
      kind: 'summary',
      caption: 'Что запомнить про относительность движения.',
      points: [
        'Скорость зависит от того, относительно чего её меряют: берег и вода видят разное.',
        'Вдоль одной прямой скорости складываются: $v = v_1 + v_2$.',
        'По течению скорости складываем, против течения — вычитаем.',
        'Лист на воде показывает скорость течения. Путь от берега считают по скорости относительно берега.',
      ],
      params: { v1: 3, v2: 2, ...ON },
    },
  ],
  quiz: [
    {
      q: 'Скорость лодки относительно воды 5 м/с, течение 2 м/с. Лодка идёт по течению. Какая скорость относительно берега?',
      options: ['3 м/с', '5 м/с', '7 м/с'],
      correct: 2,
      why: 'По течению скорости складываются: $v = v_1 + v_2 = 5 + 2 = 7$ м/с. С берега лодка быстрее, чем относительно воды.',
    },
    {
      q: 'Та же лодка развернулась против течения. Какая теперь скорость относительно берега?',
      options: ['7 м/с', '3 м/с', '2 м/с'],
      correct: 1,
      why: 'Против течения скорость течения вычитается: $5 - 2 = 3$ м/с. Лодка всё ещё идёт вверх по реке, но медленнее.',
    },
    {
      q: 'Мотор выключили, течение есть. Что увидит человек на берегу?',
      options: ['Лодка стоит на месте', 'Лодка плывёт со скоростью течения', 'Лодка сама идёт против течения'],
      correct: 1,
      why: 'Относительно воды лодка стоит, а вода движется. Относительно берега её скорость равна скорости течения — как у листа.',
    },
  ],
  controls: [
    { key: 'v1', label: 'Скорость лодки относительно воды v₁', min: -4, max: 4, step: 0.5, unit: 'м/с', digits: 1 },
    { key: 'v2', label: 'Скорость течения v₂', min: 0, max: 3, step: 0.5, unit: 'м/с', digits: 1 },
  ],
  Scene,
};
