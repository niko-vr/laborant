import { Arrow, C, Graph, num, Stage } from '../../kit';
import { MathText } from '../../math';
import type { Explainer, SceneProps } from '../../types';
import { flagOn, trace } from './helpers';

const LEFT = 56;
const RIGHT = 304;
const TOP = 58;
const BOTTOM = 128;
const PLATE_TOP = 84;
const PLATE_BOTTOM = 102;
const COIL_X = 132;
const BUMPS = 5;
const BUMP_W = 20;
const BAR_X = 28;
const BAR_W = 304;
const WINDOW = 5;

const coilPath = () => {
  let d = `M${COIL_X} ${TOP}`;
  for (let i = 0; i < BUMPS; i += 1) d += ` a${BUMP_W / 2} ${BUMP_W / 2} 0 0 1 ${BUMP_W} 0`;
  return d;
};

function Scene({ params, t, beat }: SceneProps) {
  const { L, Cap, cur, bars, graph, eq, full } = params;
  const free = beat === null;
  const curA = flagOn(cur, free, t);
  const barsA = flagOn(bars, free, t);
  const graphA = flagOn(graph, free, t);
  const eqA = flagOn(eq, free, t);

  const Tms = 2 * Math.PI * Math.sqrt(L * Cap * 1e-9) * 1000;
  const omega = (2 * Math.PI) / Tms;
  const c = Math.cos(omega * t);
  const s = Math.sin(omega * t);
  const ac = Math.abs(c);
  const as = Math.abs(s);

  const coilEnd = COIL_X + BUMPS * BUMP_W;
  const coilMid = (COIL_X + coilEnd) / 2;
  const dir = s >= 0 ? 1 : -1;
  const arrowLen = 8 + 20 * as;
  const mid = (PLATE_TOP + PLATE_BOTTOM) / 2;
  const eLen = 6 * ac;

  const prefill = free || full > 0;
  const qSeries = trace((x) => Math.cos(omega * x), t, WINDOW, prefill);
  const iSeries = trace((x) => -Math.sin(omega * x), t, WINDOW, prefill);

  const signs = [42, 50, 66, 74];
  const GY = 214;
  const GH = 62;

  return (
    <Stage label="Колебательный контур: конденсатор и катушка">
      <text x={348} y={16} textAnchor="end" fill={C.muted} fontSize={11} fontWeight={700} style={{ fontFamily: 'Nunito, system-ui' }}>
        замедлено в 1000 раз
      </text>

      <g fill="none" stroke={C.ink} strokeWidth={2.5} strokeLinecap="round" strokeLinejoin="round">
        <path d={`M${LEFT} ${PLATE_TOP} V${TOP} H${COIL_X}`} />
        <path d={coilPath()} />
        <path d={`M${coilEnd} ${TOP} H${RIGHT} V${BOTTOM} H${LEFT} V${PLATE_BOTTOM}`} />
        <line x1={LEFT - 22} x2={LEFT + 22} y1={PLATE_TOP} y2={PLATE_TOP} strokeWidth={4} />
        <line x1={LEFT - 22} x2={LEFT + 22} y1={PLATE_BOTTOM} y2={PLATE_BOTTOM} strokeWidth={4} />
      </g>
      <MathText x={LEFT - 28} y={mid + 4} size={14} color={C.ink2} anchor="end" tex="C" />
      <MathText x={coilMid} y={TOP + 20} size={14} color={C.ink2} anchor="middle" tex="L" />

      {signs.map((x) => (
        <g key={x} opacity={0.15 + 0.85 * ac}>
          <text x={x} y={PLATE_TOP - 6} textAnchor="middle" fill={c >= 0 ? C.spark : C.volt} fontSize={14} fontWeight={800} style={{ fontFamily: 'Nunito, system-ui' }}>
            {c >= 0 ? '+' : '−'}
          </text>
          <text x={x} y={PLATE_BOTTOM + 16} textAnchor="middle" fill={c >= 0 ? C.volt : C.spark} fontSize={14} fontWeight={800} style={{ fontFamily: 'Nunito, system-ui' }}>
            {c >= 0 ? '−' : '+'}
          </text>
        </g>
      ))}

      {ac > 0.12 &&
        [46, 70].map((x) => <Arrow key={x} x1={x} y1={mid - Math.sign(c || 1) * eLen} x2={x} y2={mid + Math.sign(c || 1) * eLen} color={C.volt} width={2.5} />)}
      {ac > 0.2 && <MathText x={LEFT + 36} y={mid + 4} size={13} color={C.volt} tex="E" />}

      {curA > 0 && (
        <g opacity={curA}>
          {as > 0.15 && (
            <g>
              <Arrow x1={100 - (dir * arrowLen) / 2} y1={TOP + 18} x2={100 + (dir * arrowLen) / 2} y2={TOP + 18} color={C.ok} />
              <Arrow x1={RIGHT - 16} y1={(TOP + BOTTOM) / 2 - (dir * arrowLen) / 2} x2={RIGHT - 16} y2={(TOP + BOTTOM) / 2 + (dir * arrowLen) / 2} color={C.ok} />
              <Arrow x1={200 + (dir * arrowLen) / 2} y1={BOTTOM - 14} x2={200 - (dir * arrowLen) / 2} y2={BOTTOM - 14} color={C.ok} />
              <MathText x={100} y={TOP - 4} size={13} color={C.ok} anchor="middle" tex="i" />
            </g>
          )}
          <g opacity={as} fill="none" stroke={C.spark} strokeWidth={2} strokeDasharray="5 5" strokeLinecap="round">
            <ellipse cx={coilMid} cy={TOP - 4} rx={56} ry={18} />
            <ellipse cx={coilMid} cy={TOP - 4} rx={72} ry={28} />
          </g>
          <g opacity={as}>
            <MathText x={coilMid + 78} y={TOP - 6} size={13} color={C.spark} tex="B" />
          </g>
        </g>
      )}

      {barsA > 0 && (
        <g opacity={barsA}>
          <rect x={BAR_X} y={156} width={BAR_W * c * c} height={16} fill={C.volt} stroke={C.ink} strokeWidth={2} />
          <rect x={BAR_X + BAR_W * c * c} y={156} width={BAR_W * s * s} height={16} fill={C.spark} stroke={C.ink} strokeWidth={2} />
          <rect x={BAR_X} y={156} width={BAR_W} height={16} fill="none" stroke={C.line} strokeWidth={1.5} strokeDasharray="4 4" />
          <circle cx={BAR_X + 6} cy={188} r={5} fill={C.volt} stroke={C.ink} strokeWidth={1.5} />
          <MathText x={BAR_X + 16} y={193} size={13} color={C.volt} tex="W_э" />
          <circle cx={BAR_X + 68} cy={188} r={5} fill={C.spark} stroke={C.ink} strokeWidth={1.5} />
          <MathText x={BAR_X + 78} y={193} size={13} color={C.spark} tex="W_м" />
        </g>
      )}

      {eqA > 0 && (
        <g opacity={eqA}>
          <MathText x={168} y={193} size={13} tex={`T = 2\\pi\\sqrt{LC} = ${num(Tms, 1)}\\ \\text{мс}`} />
        </g>
      )}

      {graphA > 0 && (
        <g opacity={graphA}>
          <Graph x={44} y={GY} w={276} h={GH} xMax={WINDOW} yMin={-1.15} yMax={1.15} xLabel="" yLabel="" series={[{ points: qSeries, color: C.volt }, { points: iSeries, color: C.spark }]} />
          <MathText x={48} y={GY - 2} size={12} color={C.volt} tex="q" />
          <MathText x={66} y={GY - 2} size={12} color={C.spark} tex="i" />
          <MathText x={324} y={GY + GH / 2 + 12} anchor="end" size={12} color={C.ink2} tex="t" />
        </g>
      )}
    </Stage>
  );
}

const ON = { cur: 1, bars: 1, graph: 1, eq: 1, full: 1 };

export const circuit: Explainer = {
  id: 'xi-circuit',
  grade: 'XI',
  theme: 2,
  title: 'Превращения энергии в колебательном контуре',
  initial: { L: 4, Cap: 25, ...ON },
  glossary: {
    W: { name: 'полная энергия колебаний в контуре', unit: 'Дж' },
    W_э: { name: 'энергия электрического поля конденсатора', unit: 'Дж' },
    W_м: { name: 'энергия магнитного поля катушки', unit: 'Дж' },
    q: { name: 'заряд конденсатора', unit: 'Кл' },
    q_m: { name: 'максимальный заряд конденсатора', unit: 'Кл' },
    i: { name: 'мгновенная сила тока', unit: 'А' },
    I_m: { name: 'максимальная сила тока', unit: 'А' },
    C: { name: 'ёмкость конденсатора', unit: 'Ф' },
    L: { name: 'индуктивность катушки', unit: 'Гн' },
  },
  beats: [
    {
      chapter: 'явление',
      caption: 'Заряженный конденсатор замкнули на катушку. На пластинах пока есть заряд, тока ещё не видно.',
      params: { L: 4, Cap: 25, cur: 0, bars: 0, graph: 0, eq: 0, full: 0 },
    },
    {
      chapter: 'явление',
      caption: 'Конденсатор разряжается — в цепи появляется ток, а вокруг катушки магнитное поле.',
      params: { L: 4, Cap: 25, cur: 1, bars: 0, graph: 0, eq: 0, full: 0 },
    },
    {
      chapter: 'просто',
      caption: 'Энергия электрического поля перетекает в энергию магнитного. Как вода из одного сосуда в другой: сколько ушло, столько прибыло.',
      params: { L: 4, Cap: 25, cur: 1, bars: 1, graph: 0, eq: 0, full: 0 },
    },
    {
      chapter: 'просто',
      caption: 'Ток не останавливается на нуле. Он перезаряжает конденсатор наоборот, и всё начинается сначала.',
      params: { L: 4, Cap: 25, cur: 1, bars: 1, graph: 1, eq: 0, full: 0 },
    },
    {
      chapter: 'просто',
      caption: 'Больше катушка и конденсатор — энергия переливается медленнее. Меньше — колебания чаще.',
      params: { L: 8, Cap: 40, cur: 1, bars: 1, graph: 1, eq: 0, full: 1 },
    },
    {
      chapter: 'формула',
      kind: 'formula',
      caption: 'Электрическая энергия сидит в заряде конденсатора, магнитная — в токе катушки. Их сумма не меняется.',
      formula: 'W = \\frac{q^2}{2C} + \\frac{Li^2}{2}',
      hl: ['W', 'q', 'C', 'L', 'i'],
      params: { L: 4, Cap: 25, cur: 1, bars: 1, graph: 1, eq: 0, full: 1 },
    },
    {
      chapter: 'формула',
      kind: 'formula',
      caption: 'В крайние моменты вся энергия то в конденсаторе, то в катушке. Эти два запаса равны.',
      formula: '\\frac{q_m^2}{2C} = \\frac{LI_m^2}{2}',
      hl: ['q_m', 'C', 'L', 'I_m'],
      params: { L: 4, Cap: 25, cur: 1, bars: 1, graph: 1, eq: 0, full: 1 },
    },
    {
      chapter: 'формула',
      kind: 'formula',
      caption: 'Как быстро энергия бегает туда-обратно, говорит формула Томсона. Больше L и C — больше период.',
      formula: 'T = 2\\pi\\sqrt{LC}',
      hl: ['T', 'L', 'C'],
      params: { L: 4, Cap: 25, cur: 1, bars: 1, graph: 1, eq: 1, full: 1 },
    },
    {
      chapter: 'пример',
      kind: 'example',
      caption: 'Конденсатор 10 мкФ зарядили до заряда 0,2 мКл и замкнули на катушку 4 мГн. Найдём энергию и наибольший ток.',
      given: ['q_m = 2 \\cdot 10^{-4}\\ \\text{Кл}', 'C = 10\\ \\text{мкФ} = 10^{-5}\\ \\text{Ф}', 'L = 4\\ \\text{мГн} = 4 \\cdot 10^{-3}\\ \\text{Гн}'],
      steps: [
        'W = \\frac{q_m^2}{2C}',
        'q_m^2 = (2 \\cdot 10^{-4})^2 = 4 \\cdot 10^{-8}',
        'W = \\frac{4 \\cdot 10^{-8}}{2 \\cdot 10^{-5}} = 2 \\cdot 10^{-3}\\ \\text{Дж}',
        'I_m = \\sqrt{\\frac{2W}{L}} = \\sqrt{\\frac{4 \\cdot 10^{-3}}{4 \\cdot 10^{-3}}} = 1\\ \\text{А}',
      ],
      params: { L: 4, Cap: 10, cur: 1, bars: 1, graph: 1, eq: 1, full: 1 },
    },
    {
      chapter: 'главное',
      kind: 'summary',
      caption: 'Запомни, как энергия живёт в колебательном контуре.',
      points: [
        'Заряд конденсатора и ток катушки колеблются и сменяют друг друга.',
        'Энергия поля конденсатора $W_э = q^2/(2C)$, энергия катушки $W_м = Li^2/2$.',
        'Сумма постоянна: в максимуме заряда и в максимуме тока она одна и та же.',
        'Период обмена задаёт формула Томсона: $T = 2\\pi\\sqrt{LC}$.',
      ],
      params: { L: 4, Cap: 25, ...ON },
    },
  ],
  quiz: [
    {
      q: 'Конденсатор заряжен до максимума, ток в этот миг равен нулю. Где энергия?',
      options: ['В магнитном поле катушки', 'В электрическом поле конденсатора', 'Энергии в контуре нет'],
      correct: 1,
      why: 'Ток равен нулю, поэтому магнитная энергия $Li^2/2$ тоже равна нулю. Весь запас в конденсаторе: $W = q_m^2/(2C)$.',
    },
    {
      q: 'Сопротивления в контуре нет. Что происходит с полной энергией?',
      options: ['Постепенно исчезает', 'Переходит из электрической в магнитную, сумма та же', 'Только растёт'],
      correct: 1,
      why: '$W = q^2/(2C) + Li^2/2$ не меняется. Меняется лишь доля в конденсаторе и доля в катушке.',
    },
    {
      q: 'Увеличили и индуктивность, и ёмкость. Что станет с периодом колебаний?',
      options: ['Уменьшится', 'Увеличится', 'Не изменится'],
      correct: 1,
      why: 'По формуле Томсона $T = 2\\pi\\sqrt{LC}$. Больше $L$ и $C$ — дольше энергия перетекает туда и обратно.',
    },
  ],
  controls: [
    { key: 'L', label: 'Индуктивность катушки $L$', min: 2, max: 10, step: 0.5, unit: 'мГн', digits: 1 },
    { key: 'Cap', label: 'Ёмкость конденсатора $C$', min: 10, max: 50, step: 1, unit: 'мкФ', digits: 0 },
  ],
  Scene,
};
