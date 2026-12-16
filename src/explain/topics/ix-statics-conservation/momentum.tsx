import { Arrow, C, fadeIn, Label, num, Stage } from '../../kit';
import { MathText } from '../../math';
import type { Explainer, SceneProps } from '../../types';

const S = 36;
const CART_W = 60;
const CART_H = 42;
const X1_0 = 20;
const X2 = 200;
const RAIL_Y = 150;
const CART_TOP = RAIL_Y - 6 - CART_H - 4;
const TRAVEL_AFTER = 80;
const BAR_X = 60;
const BAR_W = 280;
const ROW_BEFORE = 202;
const ROW_AFTER = 258;
const ROW_H = 28;

const ON = { barsBefore: 1, barsAfter: 1, eq: 1, law: 1 };

function Cart({ x, m, name, color, fill }: { x: number; m: number; name: string; color: string; fill: string }) {
  return (
    <g>
      <rect x={x} y={CART_TOP} width={CART_W} height={CART_H} rx={6} fill={fill} stroke={color} strokeWidth={2.5} />
      <MathText x={x + CART_W / 2} y={CART_TOP + 18} anchor="middle" size={15} color={color} tex={name} />
      <Label x={x + CART_W / 2} y={CART_TOP + 35} anchor="middle" size={14}>
        {num(m, 0)} кг
      </Label>
      <circle cx={x + 13} cy={RAIL_Y - 6} r={5.5} fill={C.ink} />
      <circle cx={x + CART_W - 13} cy={RAIL_Y - 6} r={5.5} fill={C.ink} />
    </g>
  );
}

function Segments({ y, parts, total, tag }: { y: number; parts: { value: number; color: string; name: string }[]; total: number; tag: string }) {
  let x = BAR_X;
  return (
    <g>
      <Label x={14} y={y + 19} size={13} color={C.ink2}>
        {tag}
      </Label>
      <rect x={BAR_X} y={y} width={BAR_W} height={ROW_H} rx={5} fill="none" stroke={C.line} strokeWidth={2} />
      {parts.map((p) => {
        const w = (p.value / total) * BAR_W;
        const x0 = x;
        x += w;
        if (w < 0.5) return null;
        return (
          <g key={p.name}>
            <rect x={x0} y={y} width={w} height={ROW_H} fill={p.color} opacity={0.9} stroke={C.ink} strokeWidth={2} />
            {w > 60 && (
              <MathText x={x0 + w / 2} y={y + 19} anchor="middle" size={13} color={C.paper} tex={`${p.name} = ${num(p.value, 1)}`} />
            )}
          </g>
        );
      })}
    </g>
  );
}

function Scene({ params, t, beat }: SceneProps) {
  const { m1, m2, v1, barsBefore, barsAfter, eq, law } = params;
  const free = beat === null;
  const p = m1 * v1;
  const vAfter = p / (m1 + m2);
  const tc = (X2 - CART_W - X1_0) / (S * v1);
  const post = Math.max(1.8, Math.min(3.2, TRAVEL_AFTER / (S * vAfter)));
  const period = tc + post;
  const tau = t % period;
  const edge = Math.min(1, tau / 0.3, (period - tau) / 0.3);
  const collided = tau >= tc;

  const x1 = collided ? X2 - CART_W + Math.min(TRAVEL_AFTER, vAfter * S * (tau - tc)) : X1_0 + v1 * S * tau;
  const x2 = collided ? x1 + CART_W : X2;
  const midX = (x1 + x2 + CART_W) / 2;

  const aBefore = free || barsBefore > 0 ? (free ? 1 : fadeIn(t)) : 0;
  const aAfter = (free || barsAfter > 0) && collided ? fadeIn(tau - tc, 0.15, 0.4) * (free || barsAfter > 0 ? 1 : fadeIn(t)) : 0;
  const aEq = (free || eq > 0) && collided ? fadeIn(tau - tc, 0.4, 0.4) * (free || eq > 0 ? 1 : fadeIn(t)) : 0;
  const showLaw = free || law > 0;

  return (
    <Stage label="Столкновение двух тележек">
      <line x1={10} y1={RAIL_Y} x2={350} y2={RAIL_Y} stroke={C.ink} strokeWidth={3} strokeLinecap="round" />

      <g opacity={edge}>
        <Cart x={x1} m={m1} name="m_1" color={C.volt} fill={C.water} />
        <Cart x={x2} m={m2} name="m_2" color={C.spark} fill={C.lamp} />
        {collided && <rect x={x2 - 4} y={CART_TOP + CART_H / 2 - 5} width={8} height={10} rx={2} fill={C.ink} />}

        {!collided ? (
          <>
            <Arrow x1={x1 + CART_W / 2} y1={CART_TOP - 14} x2={x1 + CART_W / 2 + v1 * 18} y2={CART_TOP - 14} color={C.volt} />
            <MathText x={x1 + CART_W / 2 + v1 * 18 + 6} y={CART_TOP - 9} color={C.volt} size={14} tex="v_1" />
            <MathText x={X2 + CART_W / 2} y={CART_TOP - 40} anchor="middle" color={C.ink2} size={13} tex="v_2 = 0" />
          </>
        ) : (
          <>
            <Arrow x1={midX} y1={CART_TOP - 14} x2={midX + vAfter * 18} y2={CART_TOP - 14} color={C.ok} />
            <MathText x={midX + vAfter * 18 + 6} y={CART_TOP - 9} color={C.ok} size={14} tex="v'" />
          </>
        )}
      </g>

      {aBefore > 0 && (
        <g opacity={aBefore}>
          <Segments y={ROW_BEFORE} total={p} tag="до" parts={[{ value: p, color: C.volt, name: 'p_1' }]} />
        </g>
      )}
      {aAfter > 0 && (
        <g opacity={aAfter}>
          <Segments
            y={ROW_AFTER}
            total={p}
            tag="после"
            parts={[
              { value: m1 * vAfter, color: C.volt, name: "p_1'" },
              { value: m2 * vAfter, color: C.spark, name: "p_2'" },
            ]}
          />
        </g>
      )}
      {aEq > 0 && (
        <g opacity={aEq}>
          <line x1={BAR_X} y1={ROW_BEFORE + ROW_H + 2} x2={BAR_X} y2={ROW_AFTER - 2} stroke={C.muted} strokeWidth={2} strokeDasharray="3 4" />
          <line x1={BAR_X + BAR_W} y1={ROW_BEFORE + ROW_H + 2} x2={BAR_X + BAR_W} y2={ROW_AFTER - 2} stroke={C.muted} strokeWidth={2} strokeDasharray="3 4" />
          <Label x={BAR_X + BAR_W / 2} y={ROW_AFTER - 8} anchor="middle" size={20}>
            =
          </Label>
        </g>
      )}
      {(aBefore > 0 || free) && (
        <Label x={BAR_X} y={ROW_BEFORE - 9} size={12} color={C.ink2}>
          импульс, кг·м/с
        </Label>
      )}

      {showLaw && (
        <MathText halo x={14} y={28} size={15} tex={"p_1 + p_2 = p_1' + p_2'"} />
      )}
      {!showLaw && barsBefore > 0 && !free && (
        <MathText halo x={14} y={28} size={15} tex="p = m v" />
      )}
      {free && (
        <>
          <MathText x={346} y={28} size={14} color={C.ink2} anchor="end" tex={`p = ${num(p, 1)}\\ кг \\cdot м/с`} />
          <MathText x={346} y={48} size={14} color={C.ok} anchor="end" tex={`v' = ${num(vAfter, 2)}\\ м/с`} />
        </>
      )}
    </Stage>
  );
}

export const momentum: Explainer = {
  id: 'ix-momentum',
  grade: 'IX',
  theme: 4,
  title: 'Закон сохранения импульса',
  initial: { m1: 2, m2: 2, v1: 2, ...ON },
  glossary: {
    p: { name: 'импульс тела', unit: 'кг·м/с' },
    p_1: { name: 'импульс первой тележки до столкновения', unit: 'кг·м/с' },
    p_2: { name: 'импульс второй тележки до столкновения', unit: 'кг·м/с' },
    "p_1'": { name: 'импульс первой тележки после столкновения', unit: 'кг·м/с' },
    "p_2'": { name: 'импульс второй тележки после столкновения', unit: 'кг·м/с' },
    v_1: { name: 'скорость первой тележки до удара', unit: 'м/с' },
    v_2: { name: 'скорость второй тележки до удара', unit: 'м/с' },
    "v'": { name: 'общая скорость сцепленных тележек', unit: 'м/с' },
  },
  beats: [
    {
      chapter: 'явление',
      caption: 'Первая тележка едет по рельсу, вторая стоит. Скоро они ударятся.',
      params: { m1: 2, m2: 2, v1: 2, barsBefore: 0, barsAfter: 0, eq: 0, law: 0 },
    },
    {
      chapter: 'явление',
      caption: 'После удара тележки сцепляются и едут вместе — но общая скорость уже меньше.',
      params: { m1: 2, m2: 2, v1: 2, barsBefore: 0, barsAfter: 0, eq: 0, law: 0 },
    },
    {
      chapter: 'просто',
      caption: 'Импульс — это «количество движения»: масса, умноженная на скорость. Он показывает, насколько трудно остановить тело.',
      params: { m1: 2, m2: 2, v1: 2, barsBefore: 1, barsAfter: 0, eq: 0, law: 0 },
    },
    {
      chapter: 'просто',
      caption: 'До удара весь импульс у первой тележки. После столкновения он делится между двумя — но сумма та же.',
      params: { m1: 2, m2: 2, v1: 2, barsBefore: 1, barsAfter: 1, eq: 0, law: 0 },
    },
    {
      chapter: 'просто',
      caption: 'Если вторая тяжелее, общая скорость после удара меньше — зато импульс всё равно сохраняется.',
      params: { m1: 2, m2: 5, v1: 2, barsBefore: 1, barsAfter: 1, eq: 1, law: 0 },
    },
    {
      chapter: 'формула',
      kind: 'formula',
      caption: 'Импульс одного тела.',
      formula: 'p = m v',
      hl: ['p', 'm', 'v'],
      params: { m1: 2, m2: 2, v1: 2, ...ON },
    },
    {
      chapter: 'формула',
      kind: 'formula',
      caption: 'При столкновении сумма импульсов не меняется, если нет внешних сил вдоль рельса.',
      formula: "p_1 + p_2 = p_1' + p_2'",
      hl: ['p_1', 'p_2', "p_1'", "p_2'"],
      params: { m1: 2, m2: 2, v1: 2, ...ON },
    },
    {
      chapter: 'пример',
      kind: 'example',
      caption: 'Тележка 2 кг летит со скоростью 3 м/с и сцепляется с покоящейся тележкой 1 кг. Найдём скорость после удара.',
      given: ['m_1 = 2\\ кг', 'v_1 = 3\\ м/с', 'm_2 = 1\\ кг', 'v_2 = 0'],
      steps: [
        "p_1 + p_2 = m_1 v_1 = 2 \\cdot 3 = 6\\ кг \\cdot м/с",
        "p_1' + p_2' = (m_1 + m_2) v'",
        "v' = \\frac{m_1 v_1}{m_1 + m_2} = \\frac{6}{3} = 2\\ м/с",
      ],
      params: { m1: 2, m2: 1, v1: 3, ...ON },
    },
    {
      chapter: 'главное',
      kind: 'summary',
      caption: 'Закон сохранения импульса.',
      points: [
        'Импульс: $p = mv$ (кг·м/с).',
        'При ударе и сцеплении импульс системы сохраняется.',
        "$p_1 + p_2 = p_1' + p_2'$ — «сколько было движения», столько и останется.",
        'Более тяжёлая тележка после удара едет медленнее, но суммарный импульс тот же.',
      ],
      params: { m1: 3, m2: 2, v1: 2, ...ON },
    },
  ],
  quiz: [
    {
      q: 'Вторая тележка вдвое тяжелее, скорость первой та же. Как изменится общий импульс до удара?',
      options: ['Удвоится', 'Не изменится', 'Уменьшится'],
      correct: 1,
      why: 'Импульс второй нулевой. До удара $p = m_1 v_1$ — зависит только от первой, масса второй на $p$ до удара не влияет.',
    },
    {
      q: 'После сцепления общая масса вдвое больше, суммарный импульс тот же. Что со скоростью?',
      options: ['Примерно вдвое меньше', 'Вдвое больше', 'Не изменится'],
      correct: 0,
      why: '$v\' = p / (m_1 + m_2)$. Импульс прежний, масса выросла — скорость уменьшается.',
    },
    {
      q: 'Почему нельзя «потерять» импульс при ударе на гладком рельсе?',
      options: ['Силы тележек — внутренние для системы', 'Потому что нет массы', 'Импульс не связан со скоростью'],
      correct: 0,
      why: 'Тележки действуют друг на друга равными силами. Внешних сил вдоль рельса нет — импульс системы сохраняется.',
    },
  ],
  controls: [
    { key: 'm1', label: 'Масса первой тележки m₁', min: 1, max: 5, step: 1, unit: 'кг', digits: 0 },
    { key: 'm2', label: 'Масса второй тележки m₂', min: 1, max: 5, step: 1, unit: 'кг', digits: 0 },
    { key: 'v1', label: 'Скорость первой v₁', min: 1, max: 3, step: 0.5, unit: 'м/с', digits: 1 },
  ],
  Scene,
};