import { Arrow, C, fadeIn, num, Readout, Stage } from '../../kit';
import { MathText } from '../../math';
import type { Explainer, SceneProps } from '../../types';
import { IntoPage, Txt } from './common';

const CX = 180;
const CY = 160;
const PX_PER_CM = 6.5;
const SPEED_K = 0.35;
const APPROACH = 3;
const MARK_XS = [30, 90, 150, 210, 270, 330];
const MARK_YS = [62, 112, 162, 212, 262];
const VEC_MAX = 36;
const VEC_MIN = 15;

function Scene({ params, t, beat }: SceneProps) {
  const { v, B, q, bfield, vec, radius: radiusFlag, eq } = params;
  const free = beat === null;
  const charged = q !== 0;
  const positive = q > 0;
  const radiusCm = charged ? (1.044 * v) / B / Math.abs(q) : 0;
  const R = radiusCm * PX_PER_CM;
  const vPx = SPEED_K * v;
  const omega = charged ? vPx / R : 0;

  const fieldOn = free || bfield > 0;
  const fieldA = fieldOn ? (free ? 1 : fadeIn(t, 0, 0.6)) : 0;
  const vecOn = free || vec > 0;
  const rightAngleA = vecOn ? (free ? 1 : fadeIn(t, 0.3, 0.5)) : 0;
  const radiusA = free || radiusFlag > 0 ? (free ? 1 : fadeIn(t, 0.2, 0.5)) : 0;
  const showEq = free || eq > 0;

  const entryY = positive ? CY + R : CY - R;
  const theta = (s: number) => (positive ? Math.PI / 2 - s : -Math.PI / 2 + s);
  const at = (s: number) => ({ x: CX + R * Math.cos(theta(s)), y: CY + R * Math.sin(theta(s)) });

  let px: number;
  let py: number;
  let ux: number;
  let uy: number;
  let swept = 0;
  if (!charged) {
    const span = 400;
    px = ((((CX + vPx * t + 20) % span) + span) % span) - 20;
    py = CY;
    ux = 1;
    uy = 0;
  } else if (!fieldOn) {
    px = CX - vPx * (APPROACH - t);
    py = entryY;
    ux = 1;
    uy = 0;
  } else {
    swept = omega * t;
    const th = theta(swept);
    px = CX + R * Math.cos(th);
    py = CY + R * Math.sin(th);
    ux = positive ? Math.sin(th) : -Math.sin(th);
    uy = positive ? -Math.cos(th) : Math.cos(th);
  }
  const fx = -Math.cos(theta(swept));
  const fy = -Math.sin(theta(swept));

  const trail: string[] = [];
  if (charged && fieldOn) {
    const total = Math.min(swept, 2 * Math.PI);
    const steps = Math.max(2, Math.ceil(total / 0.08));
    for (let k = 0; k <= steps; k += 1) {
      const p = at((total * k) / steps);
      trail.push(`${p.x.toFixed(1)},${p.y.toFixed(1)}`);
    }
  }

  const VEC = charged ? Math.max(VEC_MIN, Math.min(VEC_MAX, R * 0.8)) : VEC_MAX;
  const T = charged ? 65.6 / (Math.abs(q) * B) : 0;
  const F = 1.602e-4 * Math.abs(q) * v * B;
  const visible = px > -12 && px < 372;
  const showVectors = charged && fieldOn && visible && vecOn;

  return (
    <Stage label="Заряженная частица в однородном магнитном поле">
      {showEq && (
        <>
          <MathText halo x={14} y={26} size={15} tex={"F = |q|vB"} />
          <MathText x={14} y={46} size={14} color={C.ink2} tex={"R = \\dfrac{mv}{|q|B}"} />
        </>
      )}

      {fieldOn && (
        <g opacity={fieldA}>
          <g opacity={0.5}>
            {MARK_YS.flatMap((my) => MARK_XS.map((mx) => <IntoPage key={`${mx}-${my}`} x={mx} y={my} r={6} />))}
          </g>
          <IntoPage x={238} y={22} r={8} />
          <Txt x={252} y={27} size={13} color={C.violet}>
            B — от нас
          </Txt>
        </g>
      )}

      {charged && (
        <line x1={0} y1={entryY} x2={fieldOn ? CX : px} y2={entryY} stroke={C.muted} strokeWidth={2} strokeDasharray="2 6" strokeLinecap="round" />
      )}
      {charged && fieldOn && <circle cx={CX} cy={CY} r={R} fill="none" stroke={C.line} strokeWidth={2.5} strokeDasharray="6 6" />}
      {trail.length > 1 && <polyline points={trail.join(' ')} fill="none" stroke={C.ink2} strokeWidth={3} strokeLinecap="round" strokeLinejoin="round" />}

      {charged && fieldOn && radiusA > 0 && R >= 28 && (
        <g opacity={radiusA}>
          <circle cx={CX} cy={CY} r={3} fill={C.ink2} />
          <line x1={CX} y1={CY} x2={px} y2={py} stroke={C.ink2} strokeWidth={1.5} strokeDasharray="4 4" />
          <MathText x={CX + (px - CX) * 0.5 - ux * 11} y={CY + (py - CY) * 0.5 - uy * 11 + 5} size={14} color={C.ink2} anchor="middle" tex="R" />
        </g>
      )}

      {visible && (
        <g>
          <circle cx={px} cy={py} r={9} fill={positive ? C.spark : charged ? C.volt : C.muted} stroke={C.ink} strokeWidth={2.5} />
          {charged && (
            <>
              <line x1={px - 4} y1={py} x2={px + 4} y2={py} stroke="#fff" strokeWidth={2.4} strokeLinecap="round" />
              {positive && <line x1={px} y1={py - 4} x2={px} y2={py + 4} stroke="#fff" strokeWidth={2.4} strokeLinecap="round" />}
            </>
          )}
        </g>
      )}

      {visible && charged && showVectors && (
        <g>
          <Arrow x1={px + ux * 10} y1={py + uy * 10} x2={px + ux * (10 + VEC)} y2={py + uy * (10 + VEC)} color={C.volt} width={3.5} />
          <MathText x={px + ux * (10 + VEC) + ux * 12} y={py + uy * (10 + VEC) + uy * 12 + 5} anchor="middle" color={C.volt} size={15} tex="v" />
        </g>
      )}
      {showVectors && (
        <g>
          <Arrow x1={px + fx * 10} y1={py + fy * 10} x2={px + fx * (10 + VEC)} y2={py + fy * (10 + VEC)} color={C.spark} width={3.5} />
          <MathText x={px + fx * (10 + VEC) + fx * 12} y={py + fy * (10 + VEC) + fy * 12 + 5} anchor="middle" color={C.spark} size={15} tex="F" />
          {rightAngleA > 0 && R >= 20 && (
            <path
              d={`M${px + ux * 13 + fx * 13} ${py + uy * 13 + fy * 13} L${px + ux * 13} ${py + uy * 13} M${px + ux * 13 + fx * 13} ${py + uy * 13 + fy * 13} L${px + fx * 13} ${py + fy * 13}`}
              fill="none"
              stroke={C.ink}
              strokeWidth={2}
              opacity={rightAngleA}
            />
          )}
        </g>
      )}
      {visible && !charged && <Arrow x1={px + 12} y1={py} x2={px + 12 + VEC} y2={py} color={C.volt} width={3.5} label="v" dx={-4} dy={22} />}

      {free && (
        <>
          <Readout x={14} y={254}>
            {charged ? `R = ${num(radiusCm, 1)} см` : 'q = 0: сила не действует'}
          </Readout>
          <Readout x={14} y={272} color={C.ink2}>
            {charged ? (
              <>
                T = {num(T, 2)} мкс · F = {num(F, 1)} фН
              </>
            ) : (
              'частица летит по прямой'
            )}
          </Readout>
          <Readout x={14} y={290} color={C.muted}>
            m = 1,67·10⁻²⁷ кг
          </Readout>
        </>
      )}
    </Stage>
  );
}

const ON = { bfield: 1, vec: 1, radius: 1, eq: 1 };

export const lorentz: Explainer = {
  id: 'x-lorentz',
  grade: 'X',
  theme: 5,
  title: 'Сила Лоренца',
  initial: { v: 300, B: 40, q: 1, ...ON },
  glossary: {
    q: { name: 'заряд частицы (в элементарных зарядах e)', unit: 'e' },
    v: { name: 'скорость частицы', unit: 'м/с' },
    B: { name: 'магнитная индукция', unit: 'Тл' },
    m: { name: 'масса частицы (в сцене — протон)', unit: 'кг' },
    F: { name: 'сила Лоренца', unit: 'Н' },
    R: { name: 'радиус траектории в поле', unit: 'м' },
    T: { name: 'период обращения в магнитном поле', unit: 'с' },
  },
  beats: [
    {
      chapter: 'явление',
      caption: 'Заряженная частица летит равномерно по прямой — пока вокруг нет магнитного поля.',
      params: { v: 300, B: 40, q: 1, bfield: 0, vec: 0, radius: 0, eq: 0 },
    },
    {
      chapter: 'явление',
      caption: 'Включили однородное поле B от нас — траектория изогнулась в дугу окружности.',
      params: { v: 300, B: 40, q: 1, bfield: 1, vec: 0, radius: 0, eq: 0 },
    },
    {
      chapter: 'просто',
      caption: 'Сила Лоренца всегда перпендикулярна скорости: она не разгоняет, а только поворачивает путь.',
      params: { v: 300, B: 40, q: 1, bfield: 1, vec: 1, radius: 0, eq: 0 },
    },
    {
      chapter: 'просто',
      caption: 'Скорость больше — радиус R шире: частица «не успевает» так круто завернуть.',
      params: { v: 450, B: 40, q: 1, bfield: 1, vec: 1, radius: 1, eq: 0 },
    },
    {
      chapter: 'просто',
      caption: 'Магнитное поле сильнее — R меньше. Знак заряда задаёт, по часовой или против дуга.',
      params: { v: 300, B: 60, q: -1, bfield: 1, vec: 1, radius: 1, eq: 0 },
    },
    {
      chapter: 'формула',
      kind: 'formula',
      caption: 'Модуль силы Лоренца на заряд, движущийся перпендикулярно B.',
      formula: 'F = |q|vB',
      hl: ['F', 'q', 'v', 'B'],
      params: { v: 400, B: 50, q: 1, ...ON },
    },
    {
      chapter: 'формула',
      kind: 'formula',
      caption: 'Радиус циклотронной окружности: из равенства силы Лоренца и центростремительной.',
      formula: 'R = \\dfrac{mv}{|q|B}',
      hl: ['R', 'm', 'v', 'q', 'B'],
      params: { v: 400, B: 50, q: 1, ...ON },
    },
    {
      chapter: 'пример',
      kind: 'example',
      caption: 'Протон в поле B = 0,50 Тл летит со скоростью 2·10⁶ м/с перпендикулярно B. Найдём R.',
      given: ['m = 1{,}67 \\cdot 10^{-27}\\ \\text{кг}', 'q = 1{,}6 \\cdot 10^{-19}\\ \\text{Кл}', 'v = 2 \\cdot 10^6\\ \\text{м/с}', 'B = 0{,}50\\ \\text{Тл}'],
      steps: [
        'R = mv/(|q|B)',
        'R = 1{,}67 \\cdot 10^{-27} \\cdot 2 \\cdot 10^6 / (1{,}6 \\cdot 10^{-19} \\cdot 0{,}50)',
        'R \\approx 4{,}2 \\cdot 10^{-2}\\ \\text{м} = 4{,}2\\ \\text{см}',
      ],
      params: { v: 400, B: 50, q: 1, ...ON },
    },
    {
      chapter: 'главное',
      kind: 'summary',
      caption: 'Сила Лоренца — главное.',
      points: [
        'На движущийся заряд в поле $B$ действует $F = |q|vB\\,\\text{sin}\\,\\alpha$; при $v \\perp B$ — $F = |q|vB$.',
        'Сила ⟂ скорости — модуль скорости не меняется, путь искривляется.',
        'Радиус: $R = mv/(|q|B)$; знак $q$ определяет сторону обхода.',
        'Нейтральная частица ($q = 0$) в однородном B не отклоняется.',
      ],
      params: { v: 300, B: 40, q: 1, ...ON },
    },
  ],
  quiz: [
    {
      q: 'Скорость частицы в поле B удвоили, q и B те же, движение ⊥ B. R…',
      options: ['Увеличится вдвое', 'Уменьшится вдвое', 'Не изменится'],
      correct: 0,
      why: 'Из $R = mv/(|q|B)$ радиус прямо пропорционален $v$.',
    },
    {
      q: 'Частица движется вдоль линий B (v ∥ B). Сила Лоренца…',
      options: ['Максимальна', 'Равна нулю', 'Направлена вдоль v'],
      correct: 1,
      why: 'При $\\alpha = 0°$ множитель $\\text{sin}\\,\\alpha = 0$, значит $F = 0$.',
    },
    {
      q: 'Заменили протон на электрон при той же v и B (перпендикулярно). Направление дуги…',
      options: ['То же', 'Противоположное', 'Прямая линия'],
      correct: 1,
      why: 'Сила зависит от знака $q$: отрицательный заряд отклоняется в противоположную сторону.',
    },
  ],
  controls: [
    { key: 'v', label: 'Скорость $v$', min: 200, max: 450, step: 25, unit: 'км/с', digits: 0 },
    { key: 'B', label: 'Индукция $B$', min: 30, max: 60, step: 5, unit: 'мТл', digits: 0 },
    { key: 'q', label: 'Заряд $q$ (в $e$)', min: -2, max: 2, step: 1, unit: 'e', digits: 0 },
  ],
  Scene,
};