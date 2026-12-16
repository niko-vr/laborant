import { Arrow, C, fadeIn, num, Stage } from '../../kit';
import { MathText } from '../../math';
import type { Explainer, SceneProps } from '../../types';
import { mod } from './util';

const G = 10;
const S = 5.2;
const SN = 2.2;
const TOP = 178;
const BX = 148;
const BW = 72;
const BTOP = 128;
const PX_PER_M = 8;
const CYCLE = 3.2;

const ON = { fric: 1, limit: 1, vert: 1, eq: 1 };

function Scene({ params, t, beat }: SceneProps) {
  const { F, mu, m, fric, limit, vert, eq } = params;
  const free = beat === null;
  const N = m * G;
  const fMax = mu * N;
  const sliding = F > fMax + 1e-6;
  const fr = sliding ? fMax : F;
  const a = sliding ? (F - fMax) / m : 0;
  const tt = t % CYCLE;
  const offset = 0.5 * a * tt * tt * PX_PER_M;
  const cx = BX + BW / 2;
  const fx = BX + BW;

  const showFric = free || fric > 0;
  const showLimit = free || limit > 0;
  const showVert = free || vert > 0;
  const showEq = free || eq > 0;
  const limOp = showLimit ? (free ? 1 : fadeIn(t, 0.1)) : 0;
  const vertOp = showVert ? (free ? 1 : fadeIn(t, 0.12)) : 0;
  const eqOp = showEq ? (free ? 1 : fadeIn(t, 0.05)) : 0;

  const teeth: string[] = [];
  const t0 = mod(-offset, 10) - 20;
  for (let k = 0; k < 40; k += 1) {
    const x = t0 + k * 10;
    teeth.push(`${x},${TOP} ${x + 5},${TOP + 5}`);
  }
  const hatches: number[] = [];
  for (let k = 0; k < 11; k += 1) hatches.push(mod(k * 40 - offset, 440) - 40);

  const maxX = fx + S * fMax;
  const maxLabelX = Math.min(maxX, 332);
  const fTip = fx + S * F;
  const frTip = BX - S * fr;
  const nLen = Math.min(SN * N, 78);
  const mgTip = TOP + nLen;
  const nTip = BTOP - nLen;

  const eqTex = sliding
    ? `F_{тр} = \\mu N = ${num(fr, 1)}\\ Н`
    : `F_{тр} = F = ${num(fr, 1)}\\ Н`;

  return (
    <Stage label="Брусок на шероховатом столе: сила тяги и сила трения">
      <rect x={0} y={TOP} width={360} height={122} fill={C.table} />
      <polyline points={teeth.join(' ')} fill="none" stroke={C.muted} strokeWidth={2} strokeLinejoin="round" />
      {hatches.map((x, i) => (
        <line key={i} x1={x} y1={TOP + 52} x2={x + 14} y2={TOP + 38} stroke={C.line} strokeWidth={3} strokeLinecap="round" />
      ))}
      <line x1={0} y1={TOP} x2={360} y2={TOP} stroke={C.ink2} strokeWidth={2.5} />

      <rect x={BX} y={BTOP} width={BW} height={TOP - BTOP} rx={6} fill={C.lamp} stroke={C.ink} strokeWidth={2.6} />
      <MathText x={cx} y={BTOP + 32} anchor="middle" size={15} tex={`${num(m, 0)}\\ кг`} />

      {showLimit && fMax > 0.2 && (
        <g opacity={limOp}>
          <line x1={maxX} y1={BTOP + 2} x2={maxX} y2={TOP + 6} stroke={C.muted} strokeWidth={2} strokeDasharray="4 4" />
          <MathText
            x={maxLabelX}
            y={TOP + 22}
            anchor={maxX > 318 ? 'end' : 'middle'}
            size={12}
            color={C.ink2}
            tex={"F_{тр,\\text{макс}}"}
          />
        </g>
      )}

      {F > 0.05 && (
        <g>
          <Arrow x1={fx} y1={BTOP + 18} x2={fTip} y2={BTOP + 18} color={C.volt} width={4.5} />
          <MathText x={Math.min(fTip + 10, 348)} y={BTOP + 23} color={C.volt} size={16} tex="F" />
        </g>
      )}
      {showFric && fr > 0.05 && (
        <g>
          <Arrow x1={BX} y1={TOP - 12} x2={frTip} y2={TOP - 12} color={C.spark} width={4.5} />
          <MathText x={Math.max(frTip - 8, 8)} y={TOP - 18} anchor="end" color={C.spark} size={15} tex="F_{тр}" />
        </g>
      )}

      {showVert && (
        <g opacity={vertOp}>
          <Arrow x1={cx} y1={BTOP} x2={cx} y2={nTip} color={C.ok} width={4} />
          <MathText x={cx + 12} y={nTip + 6} color={C.ok} size={15} tex="N" />
          <Arrow x1={cx} y1={TOP} x2={cx} y2={mgTip} color={C.violet} width={4} />
          <MathText x={cx + 12} y={Math.min(mgTip + 4, 268)} color={C.violet} size={15} tex="mg" />
        </g>
      )}

      {showEq && (
        <g opacity={eqOp}>
          <MathText x={180} y={292} anchor="middle" size={14} tex={eqTex} />
        </g>
      )}
      {free && (
          <MathText halo x={12} y={22} size={14} color={C.ink2} tex={`a = ${num(a)}\\ м/с^2`} />
      )}
    </Stage>
  );
}

export const friction: Explainer = {
  id: 'ix-friction-forces',
  grade: 'IX',
  theme: 2,
  title: 'Силы трения',
  initial: { F: 4, mu: 0.4, m: 2, ...ON },
  glossary: {
    F: { name: 'сила тяги — чем тянем брусок', unit: 'Н' },
    F_тр: { name: 'сила трения', unit: 'Н' },
    μ: { name: 'коэффициент трения: насколько шершавые поверхности (без единиц)' },
    N: { name: 'сила реакции опоры — стол толкает брусок вверх', unit: 'Н' },
    m: { name: 'масса бруска', unit: 'кг' },
    g: { name: 'ускорение свободного падения, в задаче берём 10', unit: 'м/с²' },
    a: { name: 'ускорение бруска', unit: 'м/с²' },
  },
  beats: [
    {
      chapter: 'явление',
      caption: 'Тянем брусок слабо — он стоит. Его держит трение: сила трения равна тяге и смотрит назад.',
      params: { F: 4, mu: 0.4, m: 2, fric: 1, limit: 0, vert: 0, eq: 0 },
    },
    {
      chapter: 'явление',
      caption: 'Тянем сильнее — брусок всё ещё стоит. Трение покоя выросло вместе с силой тяги.',
      params: { F: 7, mu: 0.4, m: 2, fric: 1, limit: 0, vert: 0, eq: 0 },
    },
    {
      chapter: 'просто',
      caption: 'У трения покоя есть предел. Пунктир показывает черту: больше этой силы трение уже не станет.',
      params: { F: 7, mu: 0.4, m: 2, fric: 1, limit: 1, vert: 0, eq: 0 },
    },
    {
      chapter: 'просто',
      caption: 'Потянули сильнее предела — брусок поехал. Трение скольжения больше не растёт и остаётся на этой черте.',
      params: { F: 12, mu: 0.4, m: 2, fric: 1, limit: 1, vert: 0, eq: 0 },
    },
    {
      chapter: 'просто',
      caption: 'Стол толкает брусок вверх, Земля тянет вниз с такой же силой. Тяжелее брусок — выше предел трения.',
      params: { F: 12, mu: 0.4, m: 3, fric: 1, limit: 1, vert: 1, eq: 0 },
    },
    {
      chapter: 'формула',
      kind: 'formula',
      caption: 'Трение скольжения равно коэффициенту трения, умноженному на силу реакции опоры. Пока брусок стоит, трение не больше этого предела.',
      formula: 'F_{тр} = \\mu N',
      hl: ['F_тр', 'μ', 'N'],
      params: { F: 12, mu: 0.4, m: 2, ...ON },
    },
    {
      chapter: 'формула',
      kind: 'formula',
      caption: 'На ровном столе опора держит вес бруска. Гладкий стол — коэффициент меньше, и трение слабее.',
      formula: 'N = mg',
      hl: ['N', 'm', 'g'],
      params: { F: 12, mu: 0.2, m: 2, ...ON },
    },
    {
      chapter: 'пример',
      kind: 'example',
      caption: 'Брусок массой 2 кг тянут по столу силой 12 Н. Коэффициент трения 0,4. Найдём ускорение.',
      given: ['m = 2\\ кг', '\\mu = 0{,}4', 'F = 12\\ Н', 'g = 10\\ м/с^2'],
      steps: [
        'N = mg = 2 \\cdot 10 = 20\\ Н',
        'F_{тр} = \\mu N = 0{,}4 \\cdot 20 = 8\\ Н',
        'a = \\frac{F - F_{тр}}{m} = \\frac{12 - 8}{2} = 2\\ м/с^2',
      ],
      params: { F: 12, mu: 0.4, m: 2, ...ON },
    },
    {
      chapter: 'главное',
      kind: 'summary',
      caption: 'Что запомнить про силу трения.',
      points: [
        'Пока тело стоит, трение покоя равно силе тяги и растёт вместе с ней.',
        'Есть предел. Трение скольжения дальше почти не меняется: $F_{тр} = \\mu N$.',
        'На горизонтальном столе $N = mg$: тяжелее или шершавее — трение больше.',
        'Трение направлено против движения, а у покоя — против возможного скольжения.',
      ],
      params: { F: 12, mu: 0.4, m: 2, ...ON },
    },
  ],
  quiz: [
    {
      q: 'Брусок стоит. Силу тяги увеличили, но он всё ещё не едет. Что с трением покоя?',
      options: ['Уменьшилось', 'Выросло и по-прежнему равно силе тяги', 'Сразу стало равно нулю'],
      correct: 1,
      why: 'Пока тело не скользит, трение покоя подстраивается под тягу: оно равно ей и смотрит назад. Так продолжается до предела μN.',
    },
    {
      q: 'Брусок уже скользит. Силу тяги увеличили, стол тот же. Что с силой трения?',
      options: ['Выросла так же, как тяга', 'Почти не изменилась', 'Стала равна нулю'],
      correct: 1,
      why: 'Трение скольжения $F_{тр} = \\mu N$ от силы тяги не зависит. Вырастет ускорение, а не трение.',
    },
    {
      q: 'Массу бруска увеличили вдвое, стол тот же, брусок скользит. Как изменится сила трения?',
      options: ['Не изменится', 'Увеличится примерно вдвое', 'Уменьшится вдвое'],
      correct: 1,
      why: 'На столе $N = mg$. Масса вдвое больше — вдвое больше и реакция опоры, и трение $F_{тр} = \\mu N$.',
    },
  ],
  controls: [
    { key: 'F', label: 'Сила тяги F', min: 0, max: 16, step: 0.5, unit: 'Н', digits: 1 },
    { key: 'mu', label: 'Коэффициент трения μ', min: 0.1, max: 0.6, step: 0.05, digits: 2 },
    { key: 'm', label: 'Масса бруска m', min: 1, max: 3, step: 1, unit: 'кг', digits: 0 },
  ],
  Scene,
};
