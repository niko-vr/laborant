import { Arrow, C, fadeIn, Label, num, Stage } from '../../kit';
import { MathText } from '../../math';
import type { Explainer, SceneProps } from '../../types';
import { usePhase, useSmoothed } from './common';

const LEFT = 78;
const RIGHT = 232;
const TOP = 78;
const BOTTOM = 206;
const SIDE_LEN = BOTTOM - TOP;
const WIDTH = RIGHT - LEFT;
const PERIM = 2 * (WIDTH + SIDE_LEN);
const DOTS = 22;
const PLATE_LONG = 116;
const PLATE_SHORT = 128;
const R_TOP = 120;
const R_BOT = 166;
const BAR_X = 296;
const BAR_W = 30;
const BAR_BASE = 228;
const BAR_PX = 13;

const ON = { current: 1, bars: 1, law: 1 };

function pointAt(s: number) {
  let d = ((s % PERIM) + PERIM) % PERIM;
  if (d < WIDTH) return { x: LEFT + d, y: TOP };
  d -= WIDTH;
  if (d < SIDE_LEN) return { x: RIGHT, y: TOP + d };
  d -= SIDE_LEN;
  if (d < WIDTH) return { x: RIGHT - d, y: BOTTOM };
  d -= WIDTH;
  return { x: LEFT, y: BOTTOM - d };
}

function Wire({ points }: { points: [number, number][] }) {
  return <polyline points={points.map((p) => p.join(',')).join(' ')} fill="none" stroke={C.ink} strokeWidth={3} strokeLinecap="round" strokeLinejoin="round" />;
}

function Scene({ params, t, beat }: SceneProps) {
  const free = beat === null;
  const { E, r, R, current, bars, law } = params;
  const s = useSmoothed({ E, r, R }, t, 3.5);
  const I = s.E / (s.R + s.r);
  const UR = I * s.R;
  const Ur = I * s.r;
  const short = s.R < 0.06;
  const phase = usePhase(16 * Math.pow(I, 0.6), t);

  const aCurrent = free || current > 0 ? (free ? 1 : fadeIn(t)) : 0;
  const aBars = free || bars > 0 ? (free ? 1 : fadeIn(t)) : 0;
  const aLaw = free || law > 0;
  const topSeg = BAR_BASE - UR * BAR_PX;
  const topEnd = BAR_BASE - s.E * BAR_PX;
  const midUr = (topSeg + topEnd) / 2;
  const midUR = (BAR_BASE + topSeg) / 2;
  const labelUr = Math.min(midUr, midUR - 16);

  return (
    <Stage label="Полная электрическая цепь: источник с внутренним сопротивлением и резистор">
      <g transform="translate(0 12)">
        {short && aCurrent > 0 && <rect x={LEFT} y={TOP} width={WIDTH} height={SIDE_LEN} rx={6} fill="none" stroke={C.spark} strokeWidth={11} opacity={0.22} />}
        <Wire
          points={[
            [LEFT, TOP],
            [RIGHT, TOP],
            [RIGHT, R_TOP],
          ]}
        />
        <Wire
          points={[
            [RIGHT, R_BOT],
            [RIGHT, BOTTOM],
            [LEFT, BOTTOM],
            [LEFT, 182],
          ]}
        />
        <Wire
          points={[
            [LEFT, TOP],
            [LEFT, PLATE_LONG],
          ]}
        />
        <Wire
          points={[
            [LEFT, PLATE_SHORT],
            [LEFT, 150],
          ]}
        />

        <rect x={48} y={100} width={64} height={92} rx={10} fill="none" stroke={C.muted} strokeWidth={2} strokeDasharray="5 5" />
        <line x1={LEFT - 17} y1={PLATE_LONG} x2={LEFT + 17} y2={PLATE_LONG} stroke={C.ink} strokeWidth={3.5} strokeLinecap="round" />
        <line x1={LEFT - 9} y1={PLATE_SHORT} x2={LEFT + 9} y2={PLATE_SHORT} stroke={C.ink} strokeWidth={7} strokeLinecap="round" />
        <Label x={LEFT + 22} y={PLATE_LONG - 3} size={15} color={C.spark}>
          +
        </Label>
        <Label x={LEFT + 22} y={PLATE_SHORT + 12} size={17} color={C.volt}>
          −
        </Label>
        <rect x={LEFT - 8} y={150} width={16} height={32} rx={3} fill={C.table} stroke={C.ink} strokeWidth={2.5} />
        <MathText x={38} y={PLATE_LONG + 10} anchor="end" size={17} color={C.ok} tex={"\\mathcal{E}"} />
        <MathText x={38} y={172} anchor="end" size={16} color={C.spark} tex="r" />

        {!short && (
          <>
            <rect x={RIGHT - 12} y={R_TOP} width={24} height={R_BOT - R_TOP} rx={4} fill={C.table} stroke={C.ink} strokeWidth={2.5} />
            <MathText x={RIGHT + 22} y={(R_TOP + R_BOT) / 2 + 6} size={17} color={C.volt} tex="R" />
          </>
        )}
        {short && (
          <Label x={RIGHT + 14} y={(R_TOP + R_BOT) / 2 + 6} size={15} color={C.volt}>
            R = 0
          </Label>
        )}

        {aCurrent > 0 && (
          <g opacity={aCurrent}>
            {Array.from({ length: DOTS }, (_, i) => {
              const p = pointAt(phase + (i * PERIM) / DOTS);
              if (p.x === LEFT && p.y > PLATE_LONG - 4 && p.y < PLATE_SHORT + 4) return null;
              return <circle key={i} cx={p.x} cy={p.y} r={3.6} fill={C.lamp} stroke={C.ink2} strokeWidth={1.2} />;
            })}
            <Arrow x1={134} y1={TOP - 16} x2={170} y2={TOP - 16} color={C.ok} width={3} />
            <MathText x={178} y={TOP - 11} color={C.ok} size={16} tex="I" />
          </g>
        )}

        {aBars > 0 && (
          <g opacity={aBars}>
            <rect x={BAR_X} y={BAR_BASE - 12 * BAR_PX} width={BAR_W} height={12 * BAR_PX} rx={4} fill="none" stroke={C.line} strokeWidth={2} />
            <rect x={BAR_X} y={topSeg} width={BAR_W} height={UR * BAR_PX} fill={C.volt} stroke={C.ink} strokeWidth={2} />
            {Ur * BAR_PX > 0.4 && <rect x={BAR_X} y={topEnd} width={BAR_W} height={Ur * BAR_PX} fill={C.spark} stroke={C.ink} strokeWidth={2} />}
            <line x1={BAR_X - 6} y1={BAR_BASE} x2={BAR_X + BAR_W + 6} y2={BAR_BASE} stroke={C.ink} strokeWidth={3} strokeLinecap="round" />
            <MathText x={BAR_X + BAR_W / 2} y={BAR_BASE + 20} anchor="middle" size={17} color={C.ok} tex={"\\mathcal{E}"} />
            {UR * BAR_PX > 8 && (
              <MathText x={BAR_X + BAR_W + 6} y={midUR + 5} size={14} color={C.volt} tex="IR" />
            )}
            {Ur * BAR_PX > 4 && (
              <MathText x={BAR_X + BAR_W + 6} y={labelUr + 5} size={14} color={C.spark} tex="Ir" />
            )}
            <line x1={BAR_X - 4} y1={topEnd} x2={BAR_X + BAR_W + 4} y2={topEnd} stroke={C.ok} strokeWidth={2.5} strokeLinecap="round" />
          </g>
        )}
      </g>
      {aLaw && <MathText halo x={14} y={28} size={16} tex={"I = \\mathcal{E} / (R + r)"} />}
      {!aLaw && aBars > 0 && <MathText halo x={14} y={28} size={15} tex={"\\mathcal{E} = IR + Ir"} />}
      {short && (aCurrent > 0 || free) && (
        <Label x={346} y={28} size={14} color={C.spark} anchor="end">
          короткое замыкание
        </Label>
      )}
      {free && (
        <>
          <MathText x={14} y={252} size={15} color={C.ok} tex={`I = ${num(I, 2)}\\ А`} />
          <MathText x={14} y={272} size={14} color={C.volt} tex={`U = IR = ${num(UR, 1)}\\ В`} />
          <MathText x={14} y={292} size={14} color={C.spark} tex={`Ir = ${num(Ur, 1)}\\ В`} />
        </>
      )}
    </Stage>
  );
}

export const ohm: Explainer = {
  id: 'x-ohm-full',
  grade: 'X',
  theme: 4,
  title: 'Закон Ома для полной электрической цепи',
  initial: { E: 6, r: 1, R: 5, ...ON },
  glossary: {
    ℰ: { name: 'ЭДС источника', unit: 'В' },
    R: { name: 'сопротивление внешнего резистора', unit: 'Ом' },
    r: { name: 'внутреннее сопротивление источника', unit: 'Ом' },
    I: { name: 'сила тока в цепи', unit: 'А' },
    U: { name: 'напряжение на резисторе', unit: 'В' },
  },
  beats: [
    {
      chapter: 'явление',
      caption: 'Источник тока создаёт ЭДС и сам имеет маленькое внутреннее сопротивление r.',
      params: { E: 6, r: 1, R: 5, current: 0, bars: 0, law: 0 },
    },
    {
      chapter: 'явление',
      caption: 'Замыкаем цепь — по проводам побежит ток I. Чем больше сопротивление, тем слабее ток.',
      params: { E: 6, r: 1, R: 5, current: 1, bars: 0, law: 0 },
    },
    {
      chapter: 'просто',
      caption: 'ЭДС как бы «раскидывается»: часть напряжения на полезном резисторе R, часть теряется внутри источника на r.',
      params: { E: 6, r: 1, R: 5, current: 1, bars: 1, law: 0 },
    },
    {
      chapter: 'просто',
      caption: 'Уменьшаем R — ток растёт. Если R почти ноль, ток огромный: это короткое замыкание.',
      params: { E: 6, r: 1, R: 0, current: 1, bars: 1, law: 0 },
    },
    {
      chapter: 'формула',
      kind: 'formula',
      caption: 'Закон Ома для участка цепи: напряжение на резисторе.',
      formula: 'U = I R',
      hl: ['U', 'I', 'R'],
      params: { E: 6, r: 1, R: 5, ...ON },
    },
    {
      chapter: 'формула',
      kind: 'formula',
      caption: 'Полная цепь: ток зависит от ЭДС и суммы внешнего и внутреннего сопротивлений.',
      formula: 'I = \\frac{\\mathcal{E}}{R + r}',
      hl: ['I', 'R', 'r'],
      say: 'Сила тока I равна ЭДС, делённой на сумму R и r.',
      params: { E: 6, r: 1, R: 5, ...ON },
    },
    {
      chapter: 'пример',
      kind: 'example',
      caption: 'ЭДС 12 В, r = 2 Ом, R = 10 Ом. Найдём ток и напряжение на резисторе.',
      given: ['\\mathcal{E} = 12\\ В', 'r = 2\\ Ом', 'R = 10\\ Ом'],
      steps: [
        'I = \\frac{\\mathcal{E}}{R + r} = \\frac{12}{10 + 2} = 1\\ А',
        'U = I R = 1 \\cdot 10 = 10\\ В',
        'На источнике: Ir = 1 \\cdot 2 = 2\\ В;\\quad 10 + 2 = 12\\ В',
      ],
      params: { E: 12, r: 2, R: 10, ...ON },
    },
    {
      chapter: 'главное',
      kind: 'summary',
      caption: 'Полная цепь.',
      points: [
        'Ток один на всей цепи: $I = \\mathcal{E}/(R + r)$.',
        'На резисторе $U = IR$, внутри источника падает $Ir$.',
        'Чем больше $R$, тем меньше $I$.',
        'Короткое замыкание: $R \\approx 0$, $I \\approx \\mathcal{E}/r$ — очень большой ток.',
      ],
      params: { E: 6, r: 1, R: 3, ...ON },
    },
  ],
  quiz: [
    {
      q: 'R увеличили, ЭДС и r те же. Что с током?',
      options: ['Увеличится', 'Уменьшится', 'Не изменится'],
      correct: 1,
      why: 'В знаменателе $(R + r)$ больше $R$ — дробь $I = \\mathcal{E}/(R+r)$ становится меньше.',
    },
    {
      q: 'Почему напряжение на клеммах меньше ЭДС при работающем токе?',
      options: ['Часть падает на внутреннем r', 'ЭДС исчезает', 'Резистор создаёт ЭДС'],
      correct: 0,
      why: 'На внутреннем сопротивлении есть падение $Ir$. Полезному резистору достаётся $\\mathcal{E} - Ir$.',
    },
    {
      q: '$\\mathcal{E} = 6$ В, $r = 1$ Ом, $R = 0$. Примерный ток?',
      options: ['6 А', '0,5 А', '1 А'],
      correct: 0,
      why: '$I = \\mathcal{E}/r = 6/1 = 6$ А — короткое замыкание, ток максимален.',
    },
  ],
  controls: [
    { key: 'E', label: 'ЭДС источника ℰ', min: 2, max: 12, step: 1, unit: 'В', digits: 0 },
    { key: 'r', label: 'Внутреннее сопротивление r', min: 0.5, max: 5, step: 0.5, unit: 'Ом', digits: 1 },
    { key: 'R', label: 'Сопротивление резистора R', min: 0, max: 20, step: 0.5, unit: 'Ом', digits: 1 },
  ],
  Scene,
};