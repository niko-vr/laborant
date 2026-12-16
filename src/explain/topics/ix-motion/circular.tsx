import { Arrow, C, fadeIn, num, Stage } from '../../kit';
import { MathText } from '../../math';
import type { Explainer, SceneProps } from '../../types';

const CX = 180;
const CY = 158;
const RPX = 28;
const V_PX = 8;
const A_MAX = 18.75;

const ON = { vel: 1, acc: 1, ghosts: 1, labels: 1, eq: 1 };

function pin(x: number, y: number) {
  return [Math.max(8, Math.min(350, x)), Math.max(14, Math.min(292, y))] as const;
}

function Scene({ params, t, beat }: SceneProps) {
  const { R, w, vel, acc, ghosts, labels, eq } = params;
  const free = beat === null;
  const r = R * RPX;
  const v = w * R;
  const a = w * w * R;
  const showVel = free || vel > 0;
  const showAcc = free || acc > 0;
  const showGhosts = free || ghosts > 0;
  const showLabels = free || labels > 0;
  const showEq = free || eq > 0;
  const vOp = showVel ? (free ? 1 : fadeIn(t, 0.05)) : 0;
  const aOp = showAcc ? (free ? 1 : fadeIn(t, 0.15)) : 0;
  const gOp = showGhosts ? (free ? 0.42 : fadeIn(t, 0.1) * 0.42) : 0;

  const theta = 0.6 + w * t;
  const cs = Math.cos(theta);
  const sn = Math.sin(theta);
  const px = CX + r * cs;
  const py = CY - r * sn;
  const tx = -sn;
  const ty = -cs;
  const nx = -cs;
  const ny = sn;
  const vLen = V_PX * v;
  const aLen = 14 + 26 * Math.sqrt(Math.min(a, A_MAX) / A_MAX);

  const [rx, ry] = pin(CX + (px - CX) * 0.32 + tx * 14, CY + (py - CY) * 0.32 + ty * 14);
  const [vx, vy] = pin(px + tx * (vLen + 18), py + ty * (vLen + 18));
  const [ax, ay] = pin(px + nx * aLen * 0.72 - tx * 18, py + ny * aLen * 0.72 - ty * 18);

  return (
    <Stage label="Движение по окружности: скорость и ускорение к центру">
      <circle cx={CX} cy={CY} r={r} fill="none" stroke={C.line} strokeWidth={3} />
      <line x1={CX} y1={CY} x2={px} y2={py} stroke={C.muted} strokeWidth={2} strokeDasharray="4 4" />
      <circle cx={CX} cy={CY} r={4} fill={C.ink} />
      {showLabels && (
        <MathText x={rx} y={ry} size={14} anchor="middle" color={C.ink2} tex="R" />
      )}

      {showGhosts &&
        [0, 1, 2, 3, 4].map((k) => {
          const th = 0.9 + (k * 2 * Math.PI) / 5;
          const gx = CX + r * Math.cos(th);
          const gy = CY - r * Math.sin(th);
          const gtx = -Math.sin(th);
          const gty = -Math.cos(th);
          return (
            <g key={k} opacity={gOp}>
              <Arrow x1={gx} y1={gy} x2={gx + gtx * vLen} y2={gy + gty * vLen} color={C.volt} width={3} />
            </g>
          );
        })}

      {showAcc && (
        <g opacity={aOp}>
          <Arrow x1={px} y1={py} x2={px + nx * aLen} y2={py + ny * aLen} color={C.spark} width={4} />
          {showLabels && <MathText x={ax} y={ay} size={15} anchor="middle" color={C.spark} tex="a" />}
        </g>
      )}
      {showVel && (
        <g opacity={vOp}>
          <Arrow x1={px} y1={py} x2={px + tx * vLen} y2={py + ty * vLen} color={C.volt} width={4} />
          {showLabels && <MathText x={vx} y={vy} size={15} anchor="middle" color={C.volt} tex="v" />}
        </g>
      )}

      <circle cx={px} cy={py} r={10} fill={C.lamp} stroke={C.ink} strokeWidth={2.5} />

      {showEq && !free && (
        <g opacity={fadeIn(t, 0.05)}>
          <MathText x={12} y={18} size={14} color={C.volt} tex={"v = \\omega R"} />
          <MathText x={12} y={38} size={14} color={C.spark} tex={"a = \\omega^2 R"} />
        </g>
      )}
      {free && (
        <>
          <MathText x={12} y={18} size={14} color={C.volt} tex={`v = ${num(v)}\\ м/с`} />
          <MathText x={12} y={38} size={14} color={C.spark} tex={`a = ${num(a)}\\ м/с^2`} />
        </>
      )}
    </Stage>
  );
}

export const circular: Explainer = {
  id: 'ix-circular-acceleration',
  grade: 'IX',
  theme: 1,
  title: 'Ускорение при движении по окружности с постоянной угловой скоростью',
  also: ['Криволинейное движение', 'Линейная и угловая скорости', 'Период и частота'],
  initial: { R: 2.5, w: 1.5, ...ON },
  glossary: {
    v: { name: 'скорость вдоль окружности — как быстро шарик бежит по кругу', unit: 'м/с' },
    a: { name: 'ускорение к центру окружности (центростремительное)', unit: 'м/с²' },
    R: { name: 'радиус окружности', unit: 'м' },
    ω: { name: 'угловая скорость — как быстро меняется угол поворота', unit: 'рад/с' },
  },
  beats: [
    {
      chapter: 'явление',
      caption: 'Шарик равномерно бежит по кругу: за одно и то же время проходит одну и ту же дугу.',
      params: { R: 2.5, w: 1.2, vel: 0, acc: 0, ghosts: 0, labels: 0, eq: 0 },
    },
    {
      chapter: 'явление',
      caption: 'Стрелка скорости всегда лежит по касательной. Шарик словно хочет улететь прямо, но круг его поворачивает.',
      params: { R: 2.5, w: 1.2, vel: 1, acc: 0, ghosts: 0, labels: 1, eq: 0 },
    },
    {
      chapter: 'просто',
      caption: 'Величина скорости не меняется, а направление всё время другое. Скорость меняется — значит, есть ускорение.',
      params: { R: 2.5, w: 1.2, vel: 1, acc: 0, ghosts: 1, labels: 1, eq: 0 },
    },
    {
      chapter: 'просто',
      caption: 'Это ускорение смотрит в центр круга. Его называют центростремительным: оно не даёт шарику улететь по прямой.',
      params: { R: 2.5, w: 1.2, vel: 1, acc: 1, ghosts: 0, labels: 1, eq: 0 },
    },
    {
      chapter: 'просто',
      caption: 'Период — время одного оборота, частота — сколько оборотов в секунду. Быстрее крутится — период меньше.',
      params: { R: 2.5, w: 2.3, vel: 1, acc: 1, ghosts: 0, labels: 1, eq: 0 },
    },
    {
      chapter: 'формула',
      kind: 'formula',
      caption: 'Скорость вдоль круга равна угловой скорости, умноженной на радиус. Угловая скорость — как быстро растёт угол.',
      formula: 'v = \\omega R',
      hl: ['v', 'ω', 'R'],
      params: { R: 2, w: 2, ...ON, ghosts: 0 },
    },
    {
      chapter: 'формула',
      kind: 'formula',
      caption: 'Ускорение к центру равно угловой скорости в квадрате, умноженной на радиус. Быстрее крутится — ускорение растёт сильнее.',
      formula: 'a = \\omega^2 R',
      hl: ['a', 'ω', 'R'],
      params: { R: 2, w: 2, ...ON, ghosts: 0 },
    },
    {
      chapter: 'формула',
      kind: 'formula',
      caption: 'Если обычная скорость та же, а круг меньше, поворот круче — ускорение к центру больше.',
      formula: 'a = \\frac{v^2}{R}',
      hl: ['a', 'v', 'R'],
      params: { R: 1.5, w: 2, ...ON, ghosts: 0 },
    },
    {
      chapter: 'пример',
      kind: 'example',
      caption: 'Шарик идёт по окружности радиусом 2 м. Угловая скорость 2 рад/с. Найдём скорость и ускорение.',
      given: ['R = 2\\ м', '\\omega = 2\\ рад/с'],
      steps: [
        'v = \\omega R = 2 \\cdot 2 = 4\\ м/с',
        'a = \\omega^2 R = 2^2 \\cdot 2 = 8\\ м/с^2',
        'a = \\frac{v^2}{R} = \\frac{16}{2} = 8\\ м/с^2',
      ],
      params: { R: 2, w: 2, ...ON, ghosts: 0 },
    },
    {
      chapter: 'главное',
      kind: 'summary',
      caption: 'Что запомнить про движение по кругу с постоянной угловой скоростью.',
      points: [
        'Величина скорости не меняется, а направление меняется каждую секунду. Поэтому есть ускорение.',
        'Ускорение направлено к центру. Его называют центростремительным.',
        'Скорость вдоль круга: $v = \\omega R$.',
        'Ускорение к центру: $a = \\omega^2 R = \\frac{v^2}{R}$.',
        'При той же угловой скорости больший круг даёт большую скорость. При той же скорости меньший круг даёт большее ускорение.',
      ],
      params: { R: 2.5, w: 1.6, ...ON, ghosts: 0 },
    },
  ],
  quiz: [
    {
      q: 'Шарик бежит по кругу, величина скорости не меняется. Есть ли у него ускорение?',
      options: ['Нет: скорость ведь постоянна', 'Да: направление скорости всё время меняется', 'Только если круг очень большой'],
      correct: 1,
      why: 'Ускорение появляется при любом изменении скорости, в том числе при повороте. Здесь каждую секунду меняется направление.',
    },
    {
      q: 'Куда направлено ускорение при таком движении?',
      options: ['По касательной, вместе со скоростью', 'В центр окружности', 'От центра наружу'],
      correct: 1,
      why: 'Оно смотрит в центр и не даёт телу улететь по прямой. Поэтому его называют центростремительным.',
    },
    {
      q: 'Угловую скорость увеличили в 2 раза, радиус тот же. Как изменится ускорение к центру?',
      options: ['Тоже в 2 раза', 'В 4 раза', 'Не изменится'],
      correct: 1,
      why: 'В формуле $a = \\omega^2 R$ угловая скорость стоит в квадрате. В 2 раза больше ω — в 4 раза больше ускорение.',
    },
  ],
  controls: [
    { key: 'R', label: 'Радиус окружности R', min: 1.5, max: 3, step: 0.5, unit: 'м', digits: 1 },
    { key: 'w', label: 'Угловая скорость ω', min: 1, max: 2.5, step: 0.1, unit: 'рад/с', digits: 1 },
  ],
  Scene,
};
