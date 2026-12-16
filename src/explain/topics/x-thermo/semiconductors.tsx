import { Arrow, C, fadeIn, Label, Stage } from '../../kit';
import { MathText } from '../../math';
import type { Explainer, SceneProps } from '../../types';
import { Chip, clamp, ease, useAccum, useSmooth } from './common';

const COLS = 6;
const ROWS = 3;
const X0 = 52;
const DX = 50;
const Y0 = 88;
const DY = 48;
const AR = 12;
const SPAN = 270;
const LEFT = 40;
const CHAN = [Y0 + DY / 2, Y0 + DY * 1.5];
const IMP: [number, number][] = [
  [1, 1],
  [3, 0],
  [4, 2],
];
const PAIRS = 10;

const ax = (c: number) => X0 + DX * c;
const ay = (r: number) => Y0 + DY * r;
const wrap = (v: number, m: number) => ((v % m) + m) % m;

type Bond = { x1: number; y1: number; x2: number; y2: number };
const BONDS: Bond[] = [];
for (let r = 0; r < ROWS; r += 1) {
  for (let c = 0; c < COLS; c += 1) {
    if (c < COLS - 1) BONDS.push({ x1: ax(c), y1: ay(r), x2: ax(c + 1), y2: ay(r) });
    if (r < ROWS - 1) BONDS.push({ x1: ax(c), y1: ay(r), x2: ax(c), y2: ay(r + 1) });
  }
}

const LAWS = ['n_e = n_h', 'n_e \\approx N_д', 'n_h \\approx N_а'];
const KINDS = ['чистый', 'доноры', 'акцепторы'];
const KIND_COLORS = [C.ink2, C.volt, C.spark];

function Scene({ params, t, beat }: SceneProps) {
  const free = beat === null;
  const on = (flag: number) => free || flag > 0;
  const pop = (flag: number) => (free ? 1 : flag > 0 ? fadeIn(t, 0.05, 0.45) : 0);

  const mode = clamp(Math.round(params.mode), 0, 2);
  const U = useSmooth(params.U, t, 0.3);
  const np = useSmooth(Math.round(10 * clamp((params.T - 200) / 300, 0, 1) ** 1.5), t, 0.18);
  const m1 = useSmooth(mode === 1 ? 1 : 0, t, 0.18);
  const m2 = useSmooth(mode === 2 ? 1 : 0, t, 0.18);
  const clk = useAccum(t, 1);
  const accE = useAccum(t, 22 * U);
  const accH = useAccum(t, (11 * U) / DX);
  const amp = 1.4 + (3.2 * (params.T - 200)) / 300;

  const electrons: { x: number; y: number; op: number }[] = [];
  const holes: { x: number; y: number; op: number }[] = [];

  const placeE = (i: number, x0: number, yc: number, op: number) => {
    const raw = wrap(x0 - accE, SPAN);
    const x = LEFT + raw + amp * Math.sin(2.3 * clk + i * 1.9);
    const y = yc + amp * 1.4 * Math.sin(1.7 * clk + i * 2.7);
    const edge = Math.min(raw, SPAN - raw);
    electrons.push({ x, y, op: op * clamp(edge / 14, 0, 1) });
  };
  const placeH = (i: number, j0: number, row: number, op: number) => {
    const jf = wrap(j0 + accH, COLS - 1);
    const b = Math.floor(jf);
    const f = jf - b;
    const hop = ease((f - 0.65) / 0.35);
    const x = X0 + DX * (b + 0.5 + hop);
    const y = ay(row) + amp * 0.7 * Math.sin(1.9 * clk + i * 2.3);
    let o = op;
    if (b === COLS - 2) o *= 1 - hop;
    if (b === 0) o *= clamp(f / 0.3, 0, 1);
    holes.push({ x, y, op: o });
  };

  for (let i = 0; i < PAIRS; i += 1) {
    const op = clamp(np - i, 0, 1);
    if (op <= 0) continue;
    placeE(i, (i * 83.3 + 17) % SPAN, CHAN[i % 2], op);
    placeH(i, (i * 2 + 1) % (COLS - 1) + ((i * 0.37) % 1), (i + 1) % ROWS, op);
  }
  IMP.forEach(([c, r], d) => {
    if (m1 > 0.01) placeE(20 + d, ax(c) - LEFT + 16, CHAN[r === 2 ? 1 : 0], m1);
    if (m2 > 0.01) placeH(30 + d, Math.min(c, COLS - 2), r, m2);
  });

  const nE = Math.round(np) + (mode === 1 ? IMP.length : 0);
  const nH = Math.round(np) + (mode === 2 ? IMP.length : 0);
  const arrowLen = 16 + 8 * U;

  return (
    <Stage label="Электроны и дырки в кристалле полупроводника">
      <rect x={8} y={72} width={8} height={150} rx={3} fill={C.spark} stroke={C.ink} strokeWidth={2} />
      <rect x={344} y={72} width={8} height={150} rx={3} fill={C.volt} stroke={C.ink} strokeWidth={2} />
      <Label x={12} y={68} anchor="middle" size={14} color={C.spark}>
        +
      </Label>
      <Label x={348} y={68} anchor="middle" size={16} color={C.volt}>
        −
      </Label>

      {on(params.legend) && (
        <g opacity={pop(params.legend)}>
          <circle cx={18} cy={24} r={6} fill={C.volt} stroke={C.ink} strokeWidth={1.6} />
          <Label x={28} y={28} size={13} color={C.volt}>
            электрон
          </Label>
          <circle cx={128} cy={24} r={7} fill={C.paper} stroke={C.spark} strokeWidth={2.2} />
          <Label x={128} y={28} anchor="middle" size={11} color={C.spark}>
            +
          </Label>
          <Label x={140} y={28} size={13} color={C.spark}>
            дырка
          </Label>
        </g>
      )}
      {on(params.field) && U > 0.2 && (
        <g opacity={pop(params.field)}>
          <Arrow x1={332 - arrowLen} y1={24} x2={332} y2={24} color={C.spark} width={3} />
          <MathText x={324 - arrowLen} y={28} anchor="end" size={14} color={C.spark} tex={"\\vec{E}"} />
        </g>
      )}

      {BONDS.map((b, i) => (
        <line key={`b${i}`} x1={b.x1} y1={b.y1} x2={b.x2} y2={b.y2} stroke={C.line} strokeWidth={3} strokeLinecap="round" />
      ))}
      {BONDS.map((b, i) => (
        <g key={`d${i}`} fill={C.ink2}>
          <circle cx={b.x1 + (b.x2 - b.x1) * 0.38} cy={b.y1 + (b.y2 - b.y1) * 0.38} r={2.4} />
          <circle cx={b.x1 + (b.x2 - b.x1) * 0.62} cy={b.y1 + (b.y2 - b.y1) * 0.62} r={2.4} />
        </g>
      ))}
      {Array.from({ length: ROWS * COLS }, (_, k) => {
        const c = k % COLS;
        const r = Math.floor(k / COLS);
        const imp = IMP.findIndex(([ic, ir]) => ic === c && ir === r);
        return (
          <g key={`a${k}`}>
            <circle cx={ax(c)} cy={ay(r)} r={AR} fill={C.table} stroke={C.ink} strokeWidth={2} />
            <Label x={ax(c)} y={ay(r) + 4} anchor="middle" size={11}>
              Si
            </Label>
            {imp >= 0 && m1 > 0.02 && (
              <g opacity={m1}>
                <circle cx={ax(c)} cy={ay(r)} r={AR} fill={C.violet} stroke={C.ink} strokeWidth={2} />
                <Label x={ax(c)} y={ay(r) + 4} anchor="middle" size={11} color={C.paper}>
                  As
                </Label>
              </g>
            )}
            {imp >= 0 && m2 > 0.02 && (
              <g opacity={m2}>
                <circle cx={ax(c)} cy={ay(r)} r={AR} fill={C.lamp} stroke={C.ink} strokeWidth={2} />
                <Label x={ax(c)} y={ay(r) + 4} anchor="middle" size={11}>
                  B
                </Label>
              </g>
            )}
          </g>
        );
      })}

      {holes.map((h, i) => (
        <g key={`h${i}`} opacity={h.op}>
          <circle cx={h.x} cy={h.y} r={7.5} fill={C.paper} stroke={C.spark} strokeWidth={2.4} />
          <Label x={h.x} y={h.y + 4} anchor="middle" size={12} color={C.spark}>
            +
          </Label>
        </g>
      ))}
      {electrons.map((e, i) => (
        <g key={`el${i}`} opacity={e.op}>
          <circle cx={e.x} cy={e.y} r={6} fill={C.volt} stroke={C.ink} strokeWidth={1.6} />
          <Label x={e.x} y={e.y + 4} anchor="middle" size={11} color={C.paper}>
            −
          </Label>
        </g>
      ))}

      {on(params.labels) && (
        <g opacity={pop(params.labels)}>
          <MathText x={16} y={236} size={13} color={C.volt} tex={`n_e = ${nE}`} />
          <MathText x={110} y={236} size={13} color={C.spark} tex={`n_h = ${nH}`} />
        </g>
      )}
      {(free || params.eq > 0) && (
        <g opacity={free ? 1 : pop(params.eq)}>
          <MathText x={344} y={236} anchor="end" size={14} tex={LAWS[mode]} />
        </g>
      )}

      {(free || params.labels > 0) &&
        [0, 1, 2].map((i) => (
          <Chip key={`c${i}`} x={[18, 124, 230][i]} y={258} w={[96, 96, 112][i]} active={mode === i} color={KIND_COLORS[i]}>
            {KINDS[i]}
          </Chip>
        ))}
    </Stage>
  );
}

const OFF = { legend: 0, labels: 0, field: 0, eq: 0 };
const ON = { legend: 1, labels: 1, field: 1, eq: 1 };

export const semiconductors: Explainer = {
  id: 'x-semiconductors',
  grade: 'X',
  theme: 6,
  title: 'Собственная и примесная проводимость полупроводников',
  initial: { T: 360, mode: 0, U: 3, ...ON },
  glossary: {
    n_e: { name: 'концентрация свободных электронов', unit: 'м⁻³' },
    n_h: { name: 'концентрация дырок — пустых мест в связях', unit: 'м⁻³' },
    N_д: { name: 'концентрация доноров, атомов с лишним электроном', unit: 'м⁻³' },
    N_а: { name: 'концентрация акцепторов, атомов, которым не хватает электрона', unit: 'м⁻³' },
    n_1: { name: 'концентрация электронов в чистом кремнии', unit: 'м⁻³' },
    n_2: { name: 'концентрация электронов после добавления доноров', unit: 'м⁻³' },
    E: { name: 'напряжённость электрического поля', unit: 'В/м' },
  },
  beats: [
    {
      chapter: 'явление',
      caption: 'Кристалл кремния: атомы держат соседей общими парами электронов. Свободных зарядов почти нет.',
      params: { T: 210, mode: 0, U: 0, ...OFF },
    },
    {
      chapter: 'явление',
      caption: 'Нагреем кристалл. Связь рвётся: выскакивает электрон, а на его месте остаётся дырка — пустота с плюсом.',
      params: { T: 430, mode: 0, U: 0, ...OFF, legend: 1 },
    },
    {
      chapter: 'просто',
      caption: 'Дырка — это пустой стул в ряду. Соседний электрон пересаживается, и пустота шагает в другую сторону.',
      params: { T: 430, mode: 0, U: 0, ...OFF, legend: 1, labels: 1 },
    },
    {
      chapter: 'просто',
      caption: 'Включим поле. Электроны текут к плюсу, дырки — к минусу. Так чистый кристалл проводит ток сам по себе.',
      params: { T: 430, mode: 0, U: 4, ...OFF, legend: 1, labels: 1, field: 1 },
    },
    {
      chapter: 'просто',
      caption: 'Мышьяк приносит один лишний электрон. Он легко уходит гулять — это донор, проводимость n-типа.',
      params: { T: 240, mode: 1, U: 4, ...OFF, legend: 1, labels: 1, field: 1 },
    },
    {
      chapter: 'формула',
      kind: 'formula',
      caption: 'В чистом кристалле пары рождаются вместе: сколько свободных электронов, столько и дырок.',
      formula: 'n_e = n_h',
      hl: ['n_e', 'n_h'],
      params: { T: 450, mode: 0, U: 3, ...ON },
    },
    {
      chapter: 'формула',
      kind: 'formula',
      caption: 'Донор отдаёт лишний электрон. Свободных электронов примерно столько, сколько атомов примеси.',
      formula: 'n_e \\approx N_д',
      hl: ['n_e', 'N_д'],
      params: { T: 240, mode: 1, U: 3, ...ON },
    },
    {
      chapter: 'формула',
      kind: 'formula',
      caption: 'Бор забирает чужой электрон в связь. На месте чужого остаётся дырка — их столько, сколько атомов бора.',
      formula: 'n_h \\approx N_а',
      hl: ['n_h', 'N_а'],
      params: { T: 240, mode: 2, U: 3, ...ON },
    },
    {
      chapter: 'пример',
      kind: 'example',
      caption: 'В чистый кремний добавили доноры. Во сколько раз выросло число свободных электронов?',
      given: ['n_1 = 2 \\cdot 10^{16}\\ м^{-3}', 'n_2 = 2 \\cdot 10^{22}\\ м^{-3}'],
      steps: [
        '\\frac{n_2}{n_1} = \\frac{2 \\cdot 10^{22}}{2 \\cdot 10^{16}}',
        '\\frac{n_2}{n_1} = \\frac{10^{22}}{10^{16}}',
        '\\frac{n_2}{n_1} = 10^{6}',
      ],
      params: { T: 250, mode: 1, U: 3, ...ON },
    },
    {
      chapter: 'главное',
      kind: 'summary',
      caption: 'Запомни, откуда в полупроводнике берутся электроны и дырки.',
      points: [
        'Собственная проводимость: нагрев рвёт связи парами, $n_e = n_h$.',
        'Электроны идут к плюсу, дырки — к минусу. Дырка шагает навстречу электрону.',
        'Донор, например мышьяк, даёт лишний электрон: n-тип, $n_e \\approx N_д$.',
        'Акцептор, например бор, оставляет дырку: p-тип, $n_h \\approx N_а$.',
      ],
      params: { T: 420, mode: 0, U: 4, ...ON },
    },
  ],
  quiz: [
    {
      q: 'В чистом кремнии при нагреве стало больше свободных электронов. Что с дырками?',
      options: ['Их стало меньше', 'Их стало столько же, сколько электронов', 'Дырок в чистом кристалле не бывает'],
      correct: 1,
      why: 'Связь рвётся парой: один электрон и одна дырка. В чистом полупроводнике $n_e = n_h$.',
    },
    {
      q: 'К кремнию добавили мышьяк — атом с лишним электроном. Какая это проводимость?',
      options: ['Только собственная', 'n-типа, в основном электронная', 'p-типа, в основном дырочная'],
      correct: 1,
      why: 'Мышьяк — донор. Лишние электроны становятся свободными, $n_e \\approx N_д$, и их гораздо больше, чем дырок.',
    },
    {
      q: 'Слева плюс, справа минус. Куда движутся дырки?',
      options: ['К плюсу, вместе с электронами', 'К минусу', 'Они стоят на месте'],
      correct: 1,
      why: 'Дырка ведёт себя как положительный заряд: её тянет к минусу. Электроны идут в обратную сторону, к плюсу.',
    },
  ],
  controls: [
    { key: 'mode', label: 'Примесь', min: 0, max: 2, step: 1, options: ['нет', 'донорная (n-тип)', 'акцепторная (p-тип)'] },
    { key: 'T', label: 'Температура T', min: 200, max: 500, step: 10, unit: 'К', digits: 0 },
    { key: 'U', label: 'Напряжение на кристалле U', min: 0, max: 6, step: 0.5, unit: 'В', digits: 1 },
  ],
  Scene,
};
