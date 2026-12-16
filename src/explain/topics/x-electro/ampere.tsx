import { Arrow, C, fadeIn, num, Readout, Stage } from '../../kit';
import { MathText } from '../../math';
import type { Explainer, SceneProps } from '../../types';
import { clamp, IntoPage, OutOfPage, smooth, Txt } from './common';

const ROD_Y = 150;
const ROD_X1 = 80;
const ROD_X2 = 280;
const LENGTH_M = 0.5;
const PX_PER_NEWTON = 32;
const MAX_ARROW = 80;
const MARK_XS = [36, 96, 156, 216, 276, 336];
const MARK_YS = [64, 107, 150, 193, 236];

function Hand({ opacity, dx = 0 }: { opacity: number; dx?: number }) {
  const skin = C.table;
  return (
    <g opacity={opacity} transform={dx ? `translate(${dx} 0)` : undefined}>
      <rect x={6} y={168} width={136} height={124} rx={12} fill={C.paper} stroke={C.line} strokeWidth={2} />
      <g stroke={C.ink} strokeWidth={2} strokeLinejoin="round">
        <rect x={38} y={204} width={14} height={40} rx={7} fill={skin} />
        {[0, 1, 2, 3].map((i) => (
          <rect key={i} x={76} y={243 + i * 9} width={40} height={8} rx={4} fill={skin} />
        ))}
        <rect x={32} y={240} width={50} height={38} rx={8} fill={skin} />
      </g>
      <IntoPage x={57} y={259} r={9} />
      <MathText x={16} y={265} color={C.violet} size={15} tex="B" />
      <Arrow x1={96} y1={229} x2={132} y2={229} color={C.volt} width={3} />
      <MathText x={124} y={219} color={C.volt} size={15} tex="I" />
      <Arrow x1={45} y1={202} x2={45} y2={178} color={C.spark} width={3} />
      <MathText x={55} y={192} color={C.spark} size={15} tex="F" />
      <Txt x={74} y={287} color={C.ink2} size={11} anchor="middle" weight={700}>
        левая рука
      </Txt>
    </g>
  );
}

function Scene({ params, t, beat }: SceneProps) {
  const { I, B, bfield, hand, eq } = params;
  const free = beat === null;
  const fUp = I * B * LENGTH_M;
  const force = Math.abs(fUp);
  const sgn = fUp > 0 ? 1 : fUp < 0 ? -1 : 0;
  const ease = free ? 1 : smooth(t / 1.0);
  const off = -sgn * 26 * Math.tanh(force * 1.2) * ease;
  const y = ROD_Y + off;
  const intoPage = B > 0;
  const hasField = Math.abs(B) >= 0.05 && (free || bfield > 0);
  const markOpacity = 0.3 + 0.7 * Math.abs(B);
  const showHand = (free || hand > 0) && I !== 0 && hasField;
  const handA = free ? 1 : fadeIn(t, 0.2, 0.5);
  const len = clamp(force * PX_PER_NEWTON, 0, MAX_ARROW);
  const fx = 246;
  const showEq = free || eq > 0;

  return (
    <Stage label="Проводник с током в магнитном поле">
      {showEq && <MathText halo x={14} y={26} size={15} tex={"F = BIL\\,\\text{sin}\\,\\alpha"} />}

      {hasField && (
        <>
          <g opacity={markOpacity}>
            {MARK_YS.flatMap((my) =>
              MARK_XS.map((mx) => (intoPage ? <IntoPage key={`${mx}-${my}`} x={mx} y={my} r={6.5} /> : <OutOfPage key={`${mx}-${my}`} x={mx} y={my} r={6.5} />)),
            )}
          </g>
          <g>
            {intoPage ? <IntoPage x={232} y={22} r={8} /> : <OutOfPage x={232} y={22} r={8} />}
            <Txt x={246} y={27} size={13} color={C.violet}>
              B — {intoPage ? 'от нас' : 'к нам'}
            </Txt>
          </g>
        </>
      )}

      <line x1={8} y1={y} x2={352} y2={y} stroke={C.ink} strokeWidth={2.5} strokeLinecap="round" />
      <rect x={ROD_X1} y={y - 8} width={ROD_X2 - ROD_X1} height={16} rx={8} fill={C.lamp} stroke={C.ink} strokeWidth={2.5} />

      {I !== 0 && (
        <g>
          {I > 0 ? <Arrow x1={104} y1={y - 22} x2={150} y2={y - 22} color={C.volt} width={3.5} /> : <Arrow x1={150} y1={y - 22} x2={104} y2={y - 22} color={C.volt} width={3.5} />}
          <MathText x={127} y={y - 30} anchor="middle" color={C.volt} size={15} tex="I" />
        </g>
      )}

      {len >= 3 && (
        <g>
          <Arrow x1={fx} y1={sgn > 0 ? y - 10 : y + 10} x2={fx} y2={sgn > 0 ? y - 10 - len : y + 10 + len} color={C.spark} width={4} />
          <MathText x={fx + 10} y={sgn > 0 ? y - 10 - len + 8 : y + 10 + len - 2} color={C.spark} size={16} tex="F" />
        </g>
      )}

      {showHand && <Hand opacity={handA} dx={free ? 212 : 0} />}

      {free && (
        <>
          <Readout x={14} y={254}>
            F = {num(force, 2)} Н
          </Readout>
          <Readout x={14} y={272} color={C.ink2}>
            I = {num(Math.abs(I), 1)} А {I > 0 ? '→' : I < 0 ? '←' : ''} · L = {num(LENGTH_M, 1)} м
          </Readout>
          <Readout x={14} y={290} color={C.violet}>
            B = {num(Math.abs(B), 1)} Тл {B > 0 ? '(от нас)' : B < 0 ? '(к нам)' : ''}
          </Readout>
        </>
      )}
    </Stage>
  );
}

const ON = { bfield: 1, hand: 1, eq: 1 };

export const ampere: Explainer = {
  id: 'x-ampere',
  grade: 'X',
  theme: 5,
  title: 'Закон Ампера',
  initial: { I: 4, B: 0.5, ...ON },
  glossary: {
    L: { name: 'длина участка проводника, перпендикулярного полю', unit: 'м' },
    α: { name: 'угол между векторами B и направлением тока' },
    I: { name: 'сила тока в проводнике', unit: 'А' },
  },
  beats: [
    {
      chapter: 'явление',
      caption: 'Проводник с током в однородном магнитном поле. Пока тока нет — проводник ничего не чувствует.',
      params: { I: 0, B: 0.5, bfield: 1, hand: 0, eq: 0 },
    },
    {
      chapter: 'явление',
      caption: 'Пустили ток — проводник дёрнулся: на него действует сила Ампера, перпендикулярная и току, и полю.',
      params: { I: 4, B: 0.5, bfield: 1, hand: 0, eq: 0 },
    },
    {
      chapter: 'просто',
      caption: 'Правило левой руки: вектор B в ладонь, пальцы по току — отогнутый большой палец показывает силу F.',
      params: { I: 4, B: 0.5, bfield: 1, hand: 1, eq: 0 },
    },
    {
      chapter: 'просто',
      caption: 'Развернули ток в обратную сторону — сила тоже развернулась. Она всегда перпендикулярна току.',
      params: { I: -4, B: 0.5, bfield: 1, hand: 0, eq: 0 },
    },
    {
      chapter: 'просто',
      caption: 'Поле направлено «к нам» — сила меняет направление. Зависит от знаков B и I.',
      params: { I: 4, B: -0.5, bfield: 1, hand: 0, eq: 0 },
    },
    {
      chapter: 'формула',
      kind: 'formula',
      caption: 'Сила Ампера на прямой части проводника длиной L: модуль при угле α между B и током.',
      formula: 'F = BIL\\,\\text{sin}\\,\\alpha',
      hl: ['F', 'B', 'I', 'L', 'α'],
      params: { I: 4, B: 0.5, ...ON },
    },
    {
      chapter: 'формула',
      kind: 'formula',
      caption: 'Если проводник перпендикулярен полю, sin α = 1 — получаем самую употребимую форму.',
      formula: 'F = BIL',
      hl: ['F', 'B', 'I', 'L'],
      params: { I: 4, B: 1, ...ON },
    },
    {
      chapter: 'пример',
      kind: 'example',
      caption: 'Провод длиной 0,30 м перпендикулярен полю B = 0,5 Тл. Ток 2 А. Найдём силу.',
      given: ['L = 0{,}30\\ \\text{м}', 'B = 0{,}5\\ \\text{Тл}', 'I = 2\\ \\text{А}', '\\alpha = 90°', '\\text{sin}\\,\\alpha = 1'],
      steps: ['F = BIL', 'F = 0{,}5 \\cdot 2 \\cdot 0{,}30', 'F = 0{,}30\\ \\text{Н}'],
      params: { I: 2, B: 0.5, ...ON },
    },
    {
      chapter: 'главное',
      kind: 'summary',
      caption: 'Закон Ампера — главное.',
      points: [
        'На проводник с током в магнитном поле действует сила Ампера.',
        'При угле $\\alpha$ между $B$ и током: $F = BIL\\,\\text{sin}\\,\\alpha$; если проводник ⊥ $B$, то $F = BIL$.',
        'Направление F — по правилу левой руки (B, I → F).',
        'Больше $|I|$ или $|B|$ — больше сила; обратный ток меняет F на противоположную.',
      ],
      params: { I: 4, B: 0.5, ...ON },
    },
  ],
  quiz: [
    {
      q: 'Ток в проводнике увеличили вдвое, B и угол не меняли. Сила F…',
      options: ['Увеличится вдвое', 'Уменьшится вдвое', 'Не изменится'],
      correct: 0,
      why: 'В $F = BIL\\,\\text{sin}\\,\\alpha$ при неизменных $B$, $L$ и $\\alpha$ сила прямо пропорциональна $I$.',
    },
    {
      q: 'Проводник параллелен вектору B (α = 0°). Сила Ампера…',
      options: ['Максимальна', 'Равна нулю', 'Направлена вдоль провода'],
      correct: 1,
      why: '$\\text{sin}\\,0° = 0$, поэтому при $\\alpha = 0°$ получаем $F = 0$.',
    },
    {
      q: 'B направлен от нас, ток вправо. Куда направлена сила (левая рука)?',
      options: ['Вверх', 'Вниз', 'К нам'],
      correct: 0,
      why: 'По правилу левой руки: B в ладонь, пальцы по току → большой палец вверх.',
    },
  ],
  controls: [
    { key: 'I', label: 'Ток $I$ (+ вправо)', min: -5, max: 5, step: 0.5, unit: 'А', digits: 1 },
    { key: 'B', label: 'Индукция $B$ (+ от нас)', min: -1, max: 1, step: 0.1, unit: 'Тл', digits: 1 },
  ],
  Scene,
};