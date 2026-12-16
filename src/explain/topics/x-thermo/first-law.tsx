import { Arrow, C, fadeIn, num, Stage } from '../../kit';
import { MathText } from '../../math';
import type { Explainer, SceneProps } from '../../types';
import { clamp, makeMols, mix, molU, useAccum, useSmooth } from './common';

const MOLS = makeMols(12, 21);
const CX0 = 24;
const CW = 124;
const CBOT = 216;
const CTOP = 52;
const P0 = 146;
const R = 5;
const ZERO = 158;
const SC = 0.38;
const MOVE = 0.36;
const BARS = [
  { key: 'Q', x: 206, color: C.spark, tex: 'Q' },
  { key: 'U', x: 264, color: C.violet, tex: '\\Delta U' },
  { key: 'A', x: 322, color: C.ok, tex: 'A' },
] as const;

function Flame({ x, y, k }: { x: number; y: number; k: number }) {
  const h = 12 + 18 * k;
  return (
    <g>
      <path d={`M${x} ${y - h} C${x + 13} ${y - h * 0.45} ${x + 13} ${y} ${x} ${y} C${x - 13} ${y} ${x - 13} ${y - h * 0.45} ${x} ${y - h} Z`} fill={C.spark} stroke={C.ink} strokeWidth={2} strokeLinejoin="round" />
      <path d={`M${x} ${y - h * 0.5} C${x + 5} ${y - h * 0.25} ${x + 5} ${y} ${x} ${y} C${x - 5} ${y} ${x - 5} ${y - h * 0.25} ${x} ${y - h * 0.5} Z`} fill={C.lamp} />
    </g>
  );
}

function Scene({ params, t, beat }: SceneProps) {
  const free = beat === null;
  const on = (flag: number) => free || flag > 0;
  const pop = (flag: number) => (free ? 1 : flag > 0 ? fadeIn(t, 0.05, 0.45) : 0);

  const q = useSmooth(params.Q, t, 0.16);
  const a = useSmooth(params.A, t, 0.16);
  const du = q - a;
  const vals = { Q: q, U: du, A: a };

  const pY = P0 - MOVE * a;
  const h = Math.max(28, CBOT - pY);
  const u = Math.max(40, 200 + du);
  const vPx = 64 * Math.sqrt(u / 200);
  const lx = CW - 2 * R;
  const ly = Math.max(12, h - 2 * R);
  const px = useAccum(t, vPx / lx);
  const py = useAccum(t, vPx / ly);
  const col = mix(C.volt, C.spark, clamp((u - 80) / 220, 0, 1));

  return (
    <Stage label="Газ под поршнем: теплота, внутренняя энергия и работа">
      {on(params.eq) && (
        <g opacity={pop(params.eq)}>
          <MathText halo x={14} y={28} size={18} tex={'Q = \\Delta U + A'} />
        </g>
      )}

      <rect x={CX0} y={pY} width={CW} height={h} fill={C.paper} />
      <clipPath id="x-law-clip">
        <rect x={CX0 + 1} y={pY} width={CW - 2} height={Math.max(h, 1)} />
      </clipPath>
      <g clipPath="url(#x-law-clip)">
        {MOLS.map((m, i) => {
          const [ux, uy] = molU(m, px, py);
          return <circle key={i} cx={CX0 + R + ux * lx} cy={CBOT - R - uy * ly} r={R} fill={col} stroke={C.ink} strokeWidth={1.5} />;
        })}
      </g>
      <path d={`M${CX0} ${CTOP} V${CBOT} H${CX0 + CW} V${CTOP}`} fill="none" stroke={C.ink} strokeWidth={3.5} strokeLinecap="round" strokeLinejoin="round" />
      <line x1={CX0} x2={CX0 + CW + 18} y1={P0} y2={P0} stroke={C.muted} strokeWidth={1.5} strokeDasharray="4 4" />
      <rect x={CX0 - 1} y={pY - 8} width={CW + 2} height={8} rx={2} fill={C.table} stroke={C.ink} strokeWidth={2.5} />
      <line x1={CX0 + CW / 2} y1={pY - 8} x2={CX0 + CW / 2} y2={pY - 26} stroke={C.ink} strokeWidth={3} strokeLinecap="round" />
      <rect x={CX0 + CW / 2 - 14} y={pY - 32} width={28} height={7} rx={3} fill={C.ink2} />

      {Math.abs(a) < 8 && (
        <g fill={C.spark} stroke={C.ink} strokeWidth={2}>
          <rect x={CX0 - 12} y={P0 - 16} width={14} height={9} rx={2} />
          <rect x={CX0 + CW - 2} y={P0 - 16} width={14} height={9} rx={2} />
        </g>
      )}

      {on(params.arrows) && Math.abs(a) > 8 && (
        <g opacity={pop(params.arrows)}>
          <Arrow x1={CX0 + CW + 14} y1={P0} x2={CX0 + CW + 14} y2={pY} color={C.ok} width={3.5} />
          <MathText x={CX0 + CW + 14} y={Math.min(pY, P0) - 6} anchor="middle" size={15} color={C.ok} tex="A" />
        </g>
      )}

      {q > 6 && <Flame x={CX0 + 36} y={CBOT + 36} k={clamp(q / 100, 0, 1)} />}
      {q < -6 && (
        <g fill={C.water} stroke={C.volt} strokeWidth={2} strokeLinejoin="round">
          <rect x={CX0 + 8} y={CBOT + 8} width={22} height={20} rx={4} />
          <rect x={CX0 + 36} y={CBOT + 12} width={22} height={16} rx={4} />
          <rect x={CX0 + 64} y={CBOT + 6} width={22} height={22} rx={4} />
        </g>
      )}
      {on(params.arrows) && Math.abs(q) > 6 && (
        <g opacity={pop(params.arrows)}>
          <Arrow
            x1={q > 0 ? CX0 + 92 : CX0 + CW - 16}
            y1={q > 0 ? CBOT + 40 : CBOT + 6}
            x2={q > 0 ? CX0 + 92 : CX0 + CW - 16}
            y2={q > 0 ? CBOT + 16 : CBOT + 30}
            color={q > 0 ? C.spark : C.volt}
            width={3.5}
          />
          <MathText x={(q > 0 ? CX0 + 92 : CX0 + CW - 16) + 12} y={CBOT + 30} size={15} color={q > 0 ? C.spark : C.volt} tex="Q" />
        </g>
      )}

      {on(params.bars) && (
        <g opacity={pop(params.bars)}>
          <line x1={186} x2={348} y1={ZERO} y2={ZERO} stroke={C.ink2} strokeWidth={2} strokeLinecap="round" />
          {BARS.map((b) => {
            const v = vals[b.key];
            const hh = clamp(Math.abs(v), 0, 100) * SC;
            const y = v >= 0 ? ZERO - hh : ZERO;
            const labelY = v >= 8 ? y - 4 : v <= -8 ? y + hh + 14 : ZERO - 12;
            return (
              <g key={b.key}>
                <rect x={b.x - 16} y={y} width={32} height={Math.max(hh, 0.5)} rx={3} fill={b.color} stroke={C.ink} strokeWidth={2} opacity={hh < 1 ? 0 : 1} />
                <MathText x={b.x} y={clamp(labelY, 48, 248)} anchor="middle" size={12} color={b.color} tex={`${num(Math.abs(v) < 0.5 ? 0 : v, 0)}`} />
                <MathText x={b.x} y={286} anchor="middle" size={15} color={b.color} tex={b.tex} />
              </g>
            );
          })}
          <MathText x={235} y={286} anchor="middle" size={16} tex="=" />
          <MathText x={293} y={286} anchor="middle" size={16} tex="+" />
        </g>
      )}
    </Stage>
  );
}

const OFF = { arrows: 0, bars: 0, eq: 0 };
const ON = { arrows: 1, bars: 1, eq: 1 };

export const firstLaw: Explainer = {
  id: 'x-first-law',
  grade: 'X',
  theme: 2,
  title: 'Первый закон термодинамики',
  initial: { Q: 80, A: 30, ...ON },
  glossary: {
    Q: { name: 'теплота, полученная газом', unit: 'Дж' },
    U: { name: 'внутренняя энергия газа', unit: 'Дж' },
    A: { name: 'работа, совершённая самим газом', unit: 'Дж' },
  },
  beats: [
    {
      chapter: 'явление',
      caption: 'Греем газ, а поршень держим. Молекулы разгоняются — газ становится горячее.',
      params: { Q: 80, A: 0, ...OFF },
    },
    {
      chapter: 'явление',
      caption: 'Отпустим поршень. Газ расширяется и толкает его вверх — это уже работа.',
      params: { Q: 80, A: 50, ...OFF, arrows: 1 },
    },
    {
      chapter: 'просто',
      caption: 'Теплота — энергия, которую газу передали, как деньги в кошелёк. Их можно потратить или оставить себе.',
      params: { Q: 80, A: 30, ...OFF, arrows: 1, bars: 1 },
    },
    {
      chapter: 'просто',
      caption: 'Оставить себе — значит нагреться. Энергию движения молекул называют внутренней энергией.',
      params: { Q: 90, A: 20, ...OFF, arrows: 1, bars: 1 },
    },
    {
      chapter: 'просто',
      caption: 'Тепло не подводят, а газ толкает поршень. Он тратит свою энергию и остывает — как человек, который работает без еды.',
      params: { Q: 0, A: 50, ...OFF, arrows: 1, bars: 1 },
    },
    {
      chapter: 'формула',
      kind: 'formula',
      caption: 'Полученная теплота идёт на изменение внутренней энергии и на работу газа. Это первый закон.',
      formula: 'Q = \\Delta U + A',
      hl: ['Q', 'Δ', 'U', 'A'],
      params: { Q: 80, A: 30, ...ON },
    },
    {
      chapter: 'формула',
      kind: 'formula',
      caption: 'Нагрев ищут так: из полученной теплоты вычитают работу, которую газ совершил сам.',
      formula: '\\Delta U = Q - A',
      hl: ['Δ', 'U'],
      params: { Q: 80, A: 30, ...ON },
    },
    {
      chapter: 'пример',
      kind: 'example',
      caption: 'Газу сообщили теплоту, и внутренняя энергия выросла. Какую работу совершил газ?',
      given: ['Q = 800\\ Дж', '\\Delta U = 500\\ Дж'],
      steps: [
        'A = Q - \\Delta U',
        'A = 800 - 500',
        'A = 300\\ Дж',
        'Q = \\Delta U + A = 500 + 300 = 800\\ Дж',
      ],
      params: { Q: 80, A: 30, ...ON },
    },
    {
      chapter: 'главное',
      kind: 'summary',
      caption: 'Запомни, куда девается теплота.',
      points: [
        'Первый закон: $Q = \\Delta U + A$. Теплота меняет энергию газа и идёт на работу.',
        '$A$ — работа самого газа. Если газ сжимают, $A < 0$: энергию ему добавляют.',
        'Поршень закреплён, $A = 0$: вся теплота идёт на нагрев, $\\Delta U = Q$.',
        'Теплообмена нет, $Q = 0$: газ работает за счёт своей энергии и остывает.',
      ],
      params: { Q: 70, A: 20, ...ON },
    },
  ],
  quiz: [
    {
      q: 'Поршень закрепили и газ нагрели. Куда делась теплота?',
      options: ['Вся ушла в работу', 'Вся пошла на рост внутренней энергии', 'Половину в работу, половину в нагрев'],
      correct: 1,
      why: 'Объём не меняется, газ работы не совершает: $A = 0$, поэтому $\\Delta U = Q$.',
    },
    {
      q: 'Газ расширяется без теплообмена, теплоту не получает. Что с его температурой?',
      options: ['Растёт', 'Падает', 'Не меняется'],
      correct: 1,
      why: '$Q = 0$ и $A > 0$, значит $\\Delta U = -A < 0$. Внутренняя энергия падает — газ остывает.',
    },
    {
      q: 'Газ получил 100 Дж теплоты и совершил работу 40 Дж. Чему равно изменение внутренней энергии?',
      options: ['140 Дж', '60 Дж', '40 Дж'],
      correct: 1,
      why: '$\\Delta U = Q - A = 100 - 40 = 60$ Дж. Часть теплоты ушла на работу, остальное нагрело газ.',
    },
  ],
  controls: [
    { key: 'Q', label: 'Теплота Q, полученная газом', min: -100, max: 100, step: 5, unit: 'Дж', digits: 0 },
    { key: 'A', label: 'Работа газа A', min: -100, max: 100, step: 5, unit: 'Дж', digits: 0 },
  ],
  Scene,
};
