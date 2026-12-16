import { Arrow, C, fadeIn, num, Stage } from '../../kit';
import { MathText } from '../../math';
import type { Explainer, SceneProps } from '../../types';

const G = 10;
const S = 9;
const X0 = 58;
const Y0 = 42;
const VS = 3.1;
const SLOW = 0.55;
const RULER_X = 334;
const STEP = 0.25;

const ON = { launch: 1, traj: 1, horiz: 1, vert: 1, vel: 1 };

function capEnd(x1: number, y1: number, x2: number, y2: number, maxY: number) {
  let x = x2;
  let y = y2;
  if (y > maxY && y2 !== y1) {
    const k = (maxY - y1) / (y2 - y1);
    if (k > 0 && k < 1) {
      x = x1 + (x2 - x1) * k;
      y = maxY;
    }
  }
  x = Math.max(8, Math.min(352, x));
  y = Math.max(10, Math.min(maxY, y));
  return { x, y };
}

function Scene({ params, t, beat }: SceneProps) {
  const { v0, H, launch, traj, horiz, vert, vel } = params;
  const free = beat === null;
  const T = Math.sqrt((2 * H) / G);
  const cycle = T / SLOW + 1.15;
  const tau = Math.min((t % cycle) * SLOW, T);
  const px = (s: number) => X0 + v0 * s * S;
  const py = (s: number) => Y0 + 0.5 * G * s * s * S;
  const pathBottom = Y0 + H * S;
  const groundY = pathBottom + 10;

  const bx = px(tau);
  const by = py(tau);
  const vx = v0;
  const vy = G * tau;

  const showLaunch = free || launch > 0;
  const showTraj = free || traj > 0;
  const showX = free || horiz > 0;
  const showY = free || vert > 0;
  const showVel = free || vel > 0;
  const flying = tau > 0.12;
  const launchOn = showLaunch && !(showVel && flying);
  const velOn = showVel && (flying || !showLaunch);
  const op = (delay: number) => (free ? 1 : fadeIn(t, delay));

  const path: string[] = [];
  for (let k = 0; k <= 48; k += 1) {
    const s = (k / 48) * T;
    path.push(`${px(s).toFixed(1)},${py(s).toFixed(1)}`);
  }

  const marks: number[] = [];
  for (let s = 0; s <= tau + 1e-9; s += STEP) marks.push(Math.min(s, tau));
  const spaced = (coord: (s: number) => number, gap: number) => {
    const out: number[] = [];
    let last = -1e9;
    for (const s of marks) {
      const c = coord(s);
      if (c - last >= gap) {
        out.push(s);
        last = c;
      }
    }
    return out;
  };

  const vxEnd = capEnd(bx, by, bx + VS * vx, by, groundY - 4);
  const vyEnd = capEnd(bx, by, bx, by + VS * vy, groundY - 4);
  const vEnd = capEnd(bx, by, bx + VS * vx, by + VS * vy, groundY - 4);
  const vxLen = Math.hypot(vxEnd.x - bx, vxEnd.y - by);
  const vyLen = Math.hypot(vyEnd.x - bx, vyEnd.y - by);
  const vLen = Math.hypot(vEnd.x - bx, vEnd.y - by);

  return (
    <Stage label="Тело, брошенное горизонтально с обрыва">
      <path d={`M0 ${Y0 + 8} H${X0} V${groundY} H360 V300 H0 Z`} fill={C.table} />
      <path d={`M0 ${Y0 + 8} H${X0} V${groundY} H360`} fill="none" stroke={C.ink2} strokeWidth={2.5} strokeLinejoin="round" />

      <line x1={18} y1={Y0} x2={18} y2={pathBottom} stroke={C.ink2} strokeWidth={2} />
      <line x1={12} y1={Y0} x2={24} y2={Y0} stroke={C.ink2} strokeWidth={2} />
      <line x1={12} y1={pathBottom} x2={24} y2={pathBottom} stroke={C.ink2} strokeWidth={2} />
      <MathText x={28} y={Y0 + (pathBottom - Y0) / 2 + 4} size={15} color={C.ink2} tex="H" />

      {showTraj && (
        <g opacity={op(0.05)}>
          <polyline points={path.join(' ')} fill="none" stroke={C.muted} strokeWidth={2} strokeDasharray="4 5" strokeLinecap="round" />
        </g>
      )}

      {showX && (
        <g opacity={op(0.08)}>
          <line x1={bx} y1={by} x2={bx} y2={groundY} stroke={C.volt} strokeWidth={1.4} strokeDasharray="3 4" opacity={0.75} />
          {spaced(px, 14).map((s) => (
            <line key={`x${s}`} x1={px(s)} y1={groundY - 2} x2={px(s)} y2={groundY + 8} stroke={C.volt} strokeWidth={2.4} strokeLinecap="round" />
          ))}
          <circle cx={bx} cy={groundY} r={4.5} fill={C.volt} stroke={C.ink} strokeWidth={1.6} />
        </g>
      )}
      {showY && (
        <g opacity={op(0.1)}>
          <line x1={RULER_X} y1={Y0} x2={RULER_X} y2={pathBottom} stroke={C.ink2} strokeWidth={2} />
          <line x1={bx} y1={by} x2={RULER_X} y2={by} stroke={C.ok} strokeWidth={1.4} strokeDasharray="3 4" opacity={0.75} />
          {spaced(py, 12).map((s) => (
            <line key={`y${s}`} x1={RULER_X - 8} y1={py(s)} x2={RULER_X + 3} y2={py(s)} stroke={C.ok} strokeWidth={2.4} strokeLinecap="round" />
          ))}
          <circle cx={RULER_X} cy={by} r={4.5} fill={C.ok} stroke={C.ink} strokeWidth={1.6} />
        </g>
      )}

      {launchOn && (
        <g opacity={op(0)}>
          <Arrow x1={X0} y1={Y0} x2={X0 + VS * v0} y2={Y0} color={C.volt} width={4} />
          <MathText x={X0 + VS * v0 + 4} y={Y0 - 8} size={14} color={C.volt} tex="v_0" />
        </g>
      )}

      {velOn && vyLen > 8 && vxLen > 8 && (
        <g opacity={op(0.05)}>
          <line x1={vxEnd.x} y1={by} x2={vEnd.x} y2={vEnd.y} stroke={C.muted} strokeWidth={1.4} strokeDasharray="3 3" />
          <line x1={bx} y1={vyEnd.y} x2={vEnd.x} y2={vEnd.y} stroke={C.muted} strokeWidth={1.4} strokeDasharray="3 3" />
        </g>
      )}
      {velOn && vxLen > 8 && <Arrow x1={bx} y1={by} x2={vxEnd.x} y2={vxEnd.y} color={C.volt} width={3.5} />}
      {velOn && vyLen > 10 && <Arrow x1={bx} y1={by} x2={vyEnd.x} y2={vyEnd.y} color={C.ok} width={3.5} />}
      {velOn && vLen > 12 && <Arrow x1={bx} y1={by} x2={vEnd.x} y2={vEnd.y} color={C.spark} width={4} />}
      {velOn && vxLen > 16 && (
        <MathText x={(bx + vxEnd.x) / 2} y={by - 16} anchor="middle" size={13} color={C.volt} tex="v_x" />
      )}
      {velOn && vyLen > 18 && bx > 96 && (
        <MathText x={bx - 8} y={(by + vyEnd.y) / 2 + 4} anchor="end" size={13} color={C.ok} tex="v_y" />
      )}
      {velOn && vLen > 22 && (
        <MathText
          x={Math.min(vEnd.x + 14, RULER_X - 26)}
          y={Math.min(Math.max(vEnd.y + 14, by + 18), groundY - 12)}
          size={13}
          color={C.spark}
          tex="v"
        />
      )}

      <circle cx={bx} cy={by} r={7} fill={C.lamp} stroke={C.ink} strokeWidth={2.4} />

      {free && (
        <>
          <MathText x={346} y={18} anchor="end" size={13} color={C.ink2} tex={`t = ${num(T)}\\ с`} />
          <MathText x={346} y={36} anchor="end" size={13} color={C.ink2} tex={`x = ${num(v0 * T)}\\ м`} />
        </>
      )}
    </Stage>
  );
}

export const horizontalThrow: Explainer = {
  id: 'ix-horizontal-throw',
  grade: 'IX',
  theme: 2,
  title: 'Движение тела под действием силы тяжести',
  initial: { v0: 8, H: 14, ...ON },
  glossary: {
    v_0: { name: 'начальная скорость броска, направлена горизонтально', unit: 'м/с' },
    v_x: { name: 'горизонтальная скорость, она не меняется', unit: 'м/с' },
    v_y: { name: 'вертикальная скорость, растёт при падении', unit: 'м/с' },
    v: { name: 'полная скорость, направлена по касательной к траектории', unit: 'м/с' },
    x: { name: 'путь по горизонтали от точки броска', unit: 'м' },
    y: { name: 'путь вниз от точки броска', unit: 'м' },
    H: { name: 'высота обрыва, с которой бросили тело', unit: 'м' },
    g: { name: 'ускорение свободного падения, в задаче берём 10', unit: 'м/с²' },
    t: { name: 'время полёта', unit: 'с' },
  },
  beats: [
    {
      chapter: 'явление',
      caption: 'Мяч бросили горизонтально с обрыва. Он не падает отвесно: летит вперёд и одновременно вниз.',
      params: { v0: 8, H: 14, launch: 1, traj: 0, horiz: 0, vert: 0, vel: 0 },
    },
    {
      chapter: 'явление',
      caption: 'След полёта — кривая, ветвь параболы. Чем дальше летит мяч, тем круче след загибается вниз.',
      params: { v0: 8, H: 14, launch: 1, traj: 1, horiz: 0, vert: 0, vel: 0 },
    },
    {
      chapter: 'просто',
      caption: 'По горизонтали мяч никто не тормозит, воздух не считаем. Поэтому отметки на земле через равное время стоят ровно.',
      params: { v0: 8, H: 14, launch: 0, traj: 1, horiz: 1, vert: 0, vel: 0 },
    },
    {
      chapter: 'просто',
      caption: 'Вниз это обычное падение: сначала скорость вниз нулевая, потом всё больше. Отметки по высоте редеют.',
      params: { v0: 8, H: 14, launch: 0, traj: 1, horiz: 1, vert: 1, vel: 0 },
    },
    {
      chapter: 'просто',
      caption: 'Полная скорость смотрит по касательной к следу. Со временем она всё сильнее наклонена вниз.',
      params: { v0: 8, H: 14, launch: 0, traj: 1, horiz: 1, vert: 1, vel: 1 },
    },
    {
      chapter: 'формула',
      kind: 'formula',
      caption: 'По горизонтали скорость не меняется, поэтому путь равен начальной скорости, умноженной на время.',
      formula: 'x = v_0 t',
      hl: ['x', 'v_0', 't'],
      params: { v0: 8, H: 14, ...ON },
    },
    {
      chapter: 'формула',
      kind: 'formula',
      caption: 'Вниз путь считаем от точки броска. Он растёт всё быстрее: это свободное падение.',
      formula: 'y = \\frac{gt^2}{2}',
      hl: ['y', 'g', 't'],
      params: { v0: 8, H: 14, ...ON },
    },
    {
      chapter: 'формула',
      kind: 'formula',
      caption: 'Полёт кончается, когда путь вниз сравнивается с высотой обрыва. Время зависит только от высоты.',
      formula: 't = \\sqrt{\\frac{2H}{g}}',
      hl: ['t', 'H', 'g'],
      params: { v0: 10, H: 5, ...ON },
    },
    {
      chapter: 'пример',
      kind: 'example',
      caption: 'Камень бросили горизонтально со скоростью 10 м/с с высоты 5 м. Найдём время полёта и дальность.',
      given: ['v_0 = 10\\ м/с', 'H = 5\\ м', 'g = 10\\ м/с^2'],
      steps: [
        't = \\sqrt{\\frac{2H}{g}} = \\sqrt{\\frac{2 \\cdot 5}{10}} = 1\\ с',
        'x = v_0 t = 10 \\cdot 1 = 10\\ м',
        'v_y = gt = 10 \\cdot 1 = 10\\ м/с',
        'v = \\sqrt{v_0^2 + v_y^2} = \\sqrt{100 + 100} \\approx 14{,}1\\ м/с',
      ],
      params: { v0: 10, H: 5, ...ON },
    },
    {
      chapter: 'главное',
      kind: 'summary',
      caption: 'Что запомнить про бросок горизонтально.',
      points: [
        'По горизонтали скорость не меняется: $v_x = v_0$, путь $x = v_0 t$.',
        'Вниз это свободное падение: $v_y = gt$, путь вниз $y = \\frac{gt^2}{2}$.',
        'Время полёта $t = \\sqrt{2H/g}$ зависит только от высоты, не от силы броска.',
        'Дальность — горизонтальная скорость, умноженная на время полёта. Бросили сильнее — улетит дальше, падать будет столько же.',
        'Полная скорость направлена по касательной к параболе.',
      ],
      params: { v0: 8, H: 12, ...ON },
    },
  ],
  quiz: [
    {
      q: 'Высоту не меняли, а бросили горизонтально быстрее. Что изменится?',
      options: ['И время полёта, и дальность', 'Только дальность, время то же', 'Только время полёта'],
      correct: 1,
      why: 'Время падения зависит только от высоты: $t = \\sqrt{2H/g}$. Дальность $x = v_0 t$ вырастет, потому что больше горизонтальная скорость.',
    },
    {
      q: 'Чему равна вертикальная скорость в самый момент горизонтального броска?',
      options: ['Нулю', 'Начальной скорости броска', 'Ускорению свободного падения'],
      correct: 0,
      why: 'Бросок горизонтальный, вниз вначале скорости нет. Потом $v_y = gt$ растёт из нуля.',
    },
    {
      q: 'Отметки на земле через равные доли секунды стоят на равных расстояниях. Почему?',
      options: ['По горизонтали скорость не меняется', 'Потому что мяч всё время падает', 'Потому что ускорение равно g'],
      correct: 0,
      why: 'По горизонтали силу не считаем, воздух отбросили. Движение равномерное: за равное время — равный путь.',
    },
  ],
  controls: [
    { key: 'v0', label: 'Начальная скорость v₀', min: 2, max: 10, step: 1, unit: 'м/с', digits: 0 },
    { key: 'H', label: 'Высота H', min: 5, max: 18, step: 1, unit: 'м', digits: 0 },
  ],
  Scene,
};
