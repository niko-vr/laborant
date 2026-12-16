import { Arrow, C, fadeIn, num, Stage } from '../../kit';
import { MathText } from '../../math';
import type { Explainer, SceneProps } from '../../types';
import { mod } from './util';

const UNIT = 9;
const PX_PER_M = 8;
const CYCLE = 3.4;
const GROUND = 236;

const ON = { accel: 1, eq: 1 };

function Scene({ params, t, beat }: SceneProps) {
  const { F, m, accel, eq } = params;
  const free = beat === null;
  const a = F / m;
  const tt = t % CYCLE;
  const offset = 0.5 * a * tt * tt * PX_PER_M;
  const showA = free || accel > 0;
  const showEq = free || eq > 0;
  const aOp = showA ? (free ? 1 : fadeIn(t, 0.1)) : 0;
  const eqOp = showEq ? (free ? 1 : fadeIn(t, 0.05)) : 0;
  const blocks = Math.round(m);
  const cartL = 48;
  const cartR = 148;
  const bodyTop = 188;
  const cx = (cartL + cartR) / 2;
  const aLen = 18 + 64 * Math.sqrt(a / 10);

  const ticks: number[] = [];
  for (let k = -1; k < 14; k += 1) ticks.push(mod(k * 30 - offset, 420) - 30);

  return (
    <Stage label="Тележка под действием силы: ускорение зависит от силы и массы">
      <rect x={0} y={GROUND} width={360} height={64} fill={C.table} />
      <line x1={0} y1={GROUND} x2={360} y2={GROUND} stroke={C.ink2} strokeWidth={2.5} />
      {ticks.map((x, i) => (
        <line key={i} x1={x} y1={GROUND + 8} x2={x} y2={GROUND + 18} stroke={C.muted} strokeWidth={2.5} strokeLinecap="round" />
      ))}

      <g>
        <rect x={cartL} y={bodyTop} width={cartR - cartL} height={28} rx={5} fill={C.paper} stroke={C.ink} strokeWidth={2.6} />
        <circle cx={cartL + 18} cy={GROUND - 8} r={8} fill={C.ink} />
        <circle cx={cartR - 18} cy={GROUND - 8} r={8} fill={C.ink} />
        {Array.from({ length: blocks }, (_, i) => (
          <rect key={i} x={cartL + 8 + i * 18} y={bodyTop - 16} width={16} height={16} rx={3} fill={C.lamp} stroke={C.ink} strokeWidth={2} />
        ))}
        <MathText x={cx} y={bodyTop - 22} anchor="middle" size={14} color={C.ink2} tex={`m = ${num(m, 0)}\\ кг`} />
      </g>

      <g opacity={fadeIn(t, 0)}>
        <Arrow x1={cartR} y1={bodyTop + 14} x2={cartR + UNIT * F} y2={bodyTop + 14} color={C.spark} width={5} />
        <MathText x={Math.min(cartR + UNIT * F + 8, 346)} y={bodyTop + 18} color={C.spark} size={16} tex="F" />
      </g>
      {showA && (
        <g opacity={aOp}>
          <Arrow x1={cx} y1={118} x2={cx + aLen} y2={118} color={C.ok} width={5} />
          <MathText x={Math.min(cx + aLen + 8, 346)} y={114} color={C.ok} size={16} tex="a" />
        </g>
      )}

      {showEq && (
        <g opacity={eqOp}>
          <MathText
            x={14}
            y={28}
            size={15}
            tex={free ? `a = \\frac{${num(F, 0)}}{${num(m, 0)}} = ${num(a)}\\ м/с^2` : 'a = \\frac{F}{m}'}
          />
        </g>
      )}
    </Stage>
  );
}

export const newton2: Explainer = {
  id: 'ix-newton-second-law',
  grade: 'IX',
  theme: 2,
  title: 'Второй закон Ньютона',
  also: ['Взаимодействие тел', 'Сила', 'Масса'],
  initial: { F: 4, m: 2, ...ON },
  glossary: {
    F: { name: 'сила, которая тянет тележку', unit: 'Н' },
    m: { name: 'масса тележки с грузом', unit: 'кг' },
    a: { name: 'ускорение тележки', unit: 'м/с²' },
    v: { name: 'скорость тележки', unit: 'м/с' },
    v_0: { name: 'начальная скорость, здесь тележка стояла', unit: 'м/с' },
    s: { name: 'путь, который проехала тележка', unit: 'м' },
    t: { name: 'время разгона', unit: 'с' },
  },
  beats: [
    {
      chapter: 'явление',
      caption: 'Сила — это как одно тело действует на другое. Стрелка показывает, куда тянут тележку и как сильно.',
      params: { F: 4, m: 2, accel: 0, eq: 0 },
    },
    {
      chapter: 'явление',
      caption: 'Силу сделали больше. Разгон стал резче — пол «убегает» заметно быстрее.',
      params: { F: 8, m: 2, accel: 0, eq: 0 },
    },
    {
      chapter: 'просто',
      caption: 'Ускорение показывает, на сколько вырастает скорость за одну секунду. Стрелка смотрит туда же, куда сила.',
      params: { F: 4, m: 2, accel: 1, eq: 0 },
    },
    {
      chapter: 'просто',
      caption: 'Сила вдвое больше при той же массе — и ускорение вдвое больше. Как будто толкают вдвоём.',
      params: { F: 8, m: 2, accel: 1, eq: 0 },
    },
    {
      chapter: 'просто',
      caption: 'Массу увеличили, сила та же. Тяжёлую тележку труднее разогнать: ускорение стало меньше.',
      params: { F: 8, m: 4, accel: 1, eq: 0 },
    },
    {
      chapter: 'формула',
      kind: 'formula',
      caption: 'Ускорение равно силе, делённой на массу. Больше сила — больше ускорение, больше масса — меньше.',
      formula: 'a = \\frac{F}{m}',
      hl: ['a', 'F', 'm'],
      params: { F: 6, m: 2, ...ON },
    },
    {
      chapter: 'формула',
      kind: 'formula',
      caption: 'Ту же связь записывают так: сила равна массе, умноженной на ускорение.',
      formula: 'F = ma',
      hl: ['F', 'm', 'a'],
      params: { F: 6, m: 2, ...ON },
    },
    {
      chapter: 'пример',
      kind: 'example',
      caption: 'Тележку массой 2 кг тянут силой 6 Н по гладкому полу, трения нет. Она стояла. Какая скорость через 3 с?',
      given: ['F = 6\\ Н', 'm = 2\\ кг', 'v_0 = 0', 't = 3\\ с'],
      steps: [
        'a = \\frac{F}{m} = \\frac{6}{2} = 3\\ м/с^2',
        'v = v_0 + at = 0 + 3 \\cdot 3 = 9\\ м/с',
        's = \\frac{at^2}{2} = \\frac{3 \\cdot 9}{2} = 13{,}5\\ м',
      ],
      params: { F: 6, m: 2, ...ON },
    },
    {
      chapter: 'главное',
      kind: 'summary',
      caption: 'Что запомнить про второй закон Ньютона.',
      points: [
        'Сила разгоняет тело: появляется ускорение в сторону силы.',
        'Чем больше сила, тем больше ускорение.',
        'Чем больше масса, тем меньше ускорение при той же силе.',
        'Второй закон Ньютона: $a = \\frac{F}{m}$ или $F = ma$.',
      ],
      params: { F: 6, m: 2, ...ON },
    },
  ],
  quiz: [
    {
      q: 'Силу увеличили в 2 раза, масса та же. Как изменится ускорение?',
      options: ['Уменьшится в 2 раза', 'Увеличится в 2 раза', 'Не изменится'],
      correct: 1,
      why: 'По формуле $a = F/m$ масса та же, сила вдвое больше — ускорение тоже вдвое больше.',
    },
    {
      q: 'Массу увеличили в 2 раза, сила та же. Как изменится ускорение?',
      options: ['Увеличится в 2 раза', 'Уменьшится в 2 раза', 'Не изменится'],
      correct: 1,
      why: 'Ускорение обратно пропорционально массе: тяжёлое тело той же силой разогнать труднее.',
    },
    {
      q: 'Две тележки получают одинаковое ускорение. У второй масса в 3 раза больше. Сравни силы.',
      options: ['Силы равны', 'На вторую действует сила в 3 раза больше', 'На вторую действует сила в 3 раза меньше'],
      correct: 1,
      why: 'Из $F = ma$ при одинаковом ускорении сила пропорциональна массе. Масса втрое больше — и сила втрое больше.',
    },
  ],
  controls: [
    { key: 'F', label: 'Сила F', min: 1, max: 10, step: 1, unit: 'Н', digits: 0 },
    { key: 'm', label: 'Масса m', min: 1, max: 5, step: 1, unit: 'кг', digits: 0 },
  ],
  Scene,
};
