import { C, fadeIn, Graph, Label, num, Stage } from '../../kit';
import { MathText } from '../../math';
import type { Explainer, SceneProps } from '../../types';
import { clamp, useSmoothed } from './common';

const EMF = 6;
const BAR_X = 20;
const BAR_W = 320;
const BAR_Y = 66;
const BAR_H = 30;
const GX = 44;
const GY = 158;
const GW = 286;
const GH = 100;
const R_MAX = 20;

const ON = { useful: 1, loss: 1, eta: 1, graph: 1 };

const etaFn = (R: number, r: number) => R / (R + r);

function Scene({ params, t, beat }: SceneProps) {
  const free = beat === null;
  const { R, r, useful, loss, eta: etaFlag, graph } = params;
  const s = useSmoothed({ R, r }, t, 3);
  const I = EMF / (s.R + s.r);
  const usefulP = I * I * s.R;
  const lossP = I * I * s.r;
  const k = etaFn(s.R, s.r);

  const aUseful = free || useful > 0 ? (free ? 1 : fadeIn(t)) : 0;
  const aLoss = free || loss > 0 ? (free ? 1 : fadeIn(t)) : 0;
  const aEta = free || etaFlag > 0 ? (free ? 1 : fadeIn(t)) : 0;
  const aGraph = free || graph > 0 ? (free ? 1 : fadeIn(t)) : 0;
  const wUse = BAR_W * k;

  const curve: [number, number][] = [];
  for (let Rv = 0; Rv <= R_MAX + 1e-9; Rv += 0.5) curve.push([Rv, etaFn(Rv, s.r)]);
  const px = GX + (s.R / R_MAX) * GW;
  const py = GY + GH - k * GH;

  return (
    <Stage label="КПД источника тока">
      <g transform={`translate(0 ${50 * (1 - aGraph)})`}>
        <Label x={BAR_X} y={BAR_Y - 8} size={13} color={C.ink2}>
          P = ℰ·I — полная мощность источника
        </Label>
        <rect x={BAR_X} y={BAR_Y} width={BAR_W} height={BAR_H} rx={6} fill={C.table} stroke={C.ink} strokeWidth={2.5} />
        {aUseful > 0 && (
          <rect x={BAR_X} y={BAR_Y} width={Math.max(0, wUse)} height={BAR_H} rx={6} fill={C.volt} opacity={aUseful} stroke={C.ink} strokeWidth={2.5} />
        )}
        {aLoss > 0 && wUse < BAR_W - 1 && (
          <rect x={BAR_X + wUse} y={BAR_Y} width={BAR_W - wUse} height={BAR_H} rx={6} fill={C.spark} opacity={aLoss} stroke={C.ink} strokeWidth={2.5} />
        )}
        {aUseful > 0 && wUse < BAR_W - 1 && wUse > 6 && (
          <line x1={BAR_X + wUse} y1={BAR_Y} x2={BAR_X + wUse} y2={BAR_Y + BAR_H} stroke={C.ink} strokeWidth={2.5} opacity={aUseful} />
        )}
        {aEta > 0 && wUse > 64 && (
          <g opacity={aEta}>
            <MathText x={BAR_X + wUse / 2} y={BAR_Y + 21} anchor="middle" size={16} color={C.paper} tex={`\\eta = ${num(k * 100, 0)}\\ \\%`} />
          </g>
        )}
        {aEta > 0 && wUse <= 64 && (
          <g opacity={aEta}>
            <MathText x={BAR_X + BAR_W - 8} y={BAR_Y + 21} anchor="end" size={16} color={C.paper} tex={`\\eta = ${num(k * 100, 0)}\\ \\%`} />
          </g>
        )}

        {aUseful > 0 && (
          <g opacity={aUseful}>
            <Label x={BAR_X} y={BAR_Y + BAR_H + 20} size={14} color={C.volt}>
              {free ? `полезная ${num(usefulP, 1)} Вт` : 'полезная: I²R'}
            </Label>
          </g>
        )}
        {aLoss > 0 && (
          <g opacity={aLoss}>
            <Label x={BAR_X + BAR_W} y={BAR_Y + BAR_H + 20} size={14} color={C.spark} anchor="end">
              {free ? `потери ${num(lossP, 1)} Вт` : 'потери: I²r'}
            </Label>
          </g>
        )}
      </g>

      {aGraph > 0 && (
        <g opacity={aGraph}>
          <Graph x={GX} y={GY} w={GW} h={GH} xMax={R_MAX} yMin={0} yMax={1} xLabel="R, Ом" yLabel="η" series={[{ points: curve, color: C.volt }]} />
          {[0, 5, 10, 15].map((v) => (
            <g key={v}>
              <line x1={GX + (v / R_MAX) * GW} y1={GY + GH} x2={GX + (v / R_MAX) * GW} y2={GY + GH + 5} stroke={C.ink2} strokeWidth={1.5} />
              <Label x={GX + (v / R_MAX) * GW} y={GY + GH + 19} anchor="middle" size={11} color={C.ink2}>
                {v}
              </Label>
            </g>
          ))}
          {[0.5, 1].map((v) => (
            <g key={v}>
              <line x1={GX - 5} y1={GY + GH - v * GH} x2={GX} y2={GY + GH - v * GH} stroke={C.ink2} strokeWidth={1.5} />
              <Label x={GX - 8} y={GY + GH - v * GH + 4} anchor="end" size={11} color={C.ink2}>
                {num(v, 1)}
              </Label>
            </g>
          ))}
          <line x1={GX} y1={py} x2={px} y2={py} stroke={C.muted} strokeWidth={1.5} strokeDasharray="3 4" />
          <line x1={px} y1={py} x2={px} y2={GY + GH} stroke={C.muted} strokeWidth={1.5} strokeDasharray="3 4" />
          <circle cx={px} cy={py} r={6.5} fill={C.lamp} stroke={C.ink} strokeWidth={2.5} />
          <Label x={clamp(px, GX + 34, GX + GW - 34)} y={py - 12 < GY - 4 ? py + 24 : py - 12} anchor="middle" size={13} color={C.ink}>
            {num(k * 100, 0)} %
          </Label>
        </g>
      )}

      {(aGraph > 0 || free) && (
        <MathText halo x={14} y={24} size={15} tex={"\\eta = U / \\mathcal{E} = R / (R + r)"} />
      )}
      {aEta > 0 && !aGraph && !free && (
        <MathText halo x={14} y={24} size={15} tex={"\\eta = P_{пол} / P_{полн}"} />
      )}
      {free && (
        <MathText x={346} y={24} size={13} color={C.ink2} anchor="end" tex={`\\mathcal{E} = ${EMF}\\ В`} />
      )}
    </Stage>
  );
}

export const efficiency: Explainer = {
  id: 'x-source-efficiency',
  grade: 'X',
  theme: 4,
  title: 'КПД источника тока',
  initial: { R: 5, r: 1, ...ON },
  glossary: {
    η: { name: 'КПД — доля полезной мощности', unit: '%' },
    R: { name: 'сопротивление внешней нагрузки', unit: 'Ом' },
    r: { name: 'внутреннее сопротивление источника', unit: 'Ом' },
    P: { name: 'мощность', unit: 'Вт' },
    P_пол: { name: 'полезная мощность на нагрузке', unit: 'Вт' },
    P_полн: { name: 'полная мощность источника', unit: 'Вт' },
    U: { name: 'напряжение на нагрузке', unit: 'В' },
    ℰ: { name: 'ЭДС источника', unit: 'В' },
    I: { name: 'сила тока', unit: 'А' },
  },
  beats: [
    {
      chapter: 'явление',
      caption: 'Источник отдаёт цепи мощность. Часть идёт в дело, часть согревает сам источник.',
      params: { R: 5, r: 1, useful: 0, loss: 0, eta: 0, graph: 0 },
    },
    {
      chapter: 'явление',
      caption: 'Полезная мощность — та, что выделяется на внешнем резисторе R и может выполнять работу.',
      params: { R: 5, r: 1, useful: 1, loss: 0, eta: 0, graph: 0 },
    },
    {
      chapter: 'просто',
      caption: 'Потери — это тепло на внутреннем сопротивлении r. Они неизбежны, пока в цепи есть ток.',
      params: { R: 5, r: 1, useful: 1, loss: 1, eta: 0, graph: 0 },
    },
    {
      chapter: 'просто',
      caption: 'КПД η показывает, какая доля полной мощности пошла в полезную. Чем больше R по сравнению с r, тем выше КПД.',
      params: { R: 15, r: 1, useful: 1, loss: 1, eta: 1, graph: 0 },
    },
    {
      chapter: 'формула',
      kind: 'formula',
      caption: 'КПД как отношение полезной мощности к полной.',
      formula: '\\eta = \\frac{P_{пол}}{P_{полн}}',
      hl: ['η', 'P_пол', 'P_полн'],
      params: { R: 10, r: 1, ...ON },
    },
    {
      chapter: 'формула',
      kind: 'formula',
      caption: 'Через сопротивления: КПД равен доле R в сумме R + r.',
      formula: '\\eta = \\frac{R}{R + r}',
      hl: ['η', 'R', 'r'],
      params: { R: 10, r: 1, ...ON },
    },
    {
      chapter: 'пример',
      kind: 'example',
      caption: 'ℰ = 6 В, r = 1 Ом, R = 4 Ом. Найдём ток, мощности и КПД.',
      given: ['\\mathcal{E} = 6\\ В', 'r = 1\\ Ом', 'R = 4\\ Ом'],
      steps: [
        'I = \\frac{\\mathcal{E}}{R + r} = \\frac{6}{5} = 1{,}2\\ А',
        'P_{пол} = I^2 R = 1{,}44 \\cdot 4 = 5{,}76\\ Вт',
        'P_{полн} = \\mathcal{E} I = 7{,}2\\ Вт',
        '\\eta = P_{пол}/P_{полн} = 5{,}76/7{,}2 = 0{,}8\\ (80\\ \\%)',
      ],
      params: { R: 4, r: 1, ...ON },
    },
    {
      chapter: 'главное',
      kind: 'summary',
      caption: 'КПД источника.',
      points: [
        'Полная мощность $P_{полн} = \\mathcal{E} I$, полезная $P_{пол} = I^2 R$.',
        'Потери на $r$: $I^2 r$.',
        '$\\eta = P_{пол}/P_{полн} = R/(R+r)$.',
        'Максимальный КПД стремится к 100%, когда $R \\gg r$.',
      ],
      params: { R: 12, r: 1, ...ON },
    },
  ],
  quiz: [
    {
      q: 'R увеличили, r постоянно. Что с КПД?',
      options: ['Увеличится', 'Уменьшится', 'Всегда 50%'],
      correct: 0,
      why: '$\\eta = R/(R+r)$ — при большем $R$ доля полезной мощности растёт.',
    },
    {
      q: 'Почему при $R = 0$ КПД равен нулю?',
      options: ['Вся мощность уходит в потери на r', 'ЭДС исчезает', 'Ток не течёт'],
      correct: 0,
      why: 'Нагрузки нет — полезная $I^2 R = 0$, вся энергия греет источник.',
    },
    {
      q: '$R = r$. Какой примерно КПД?',
      options: ['50%', '100%', '0%'],
      correct: 0,
      why: '$\\eta = R/(R+r) = r/(2r) = 0{,}5$ — половина мощности полезная, половина в источнике.',
    },
  ],
  controls: [
    { key: 'R', label: 'Сопротивление резистора R', min: 0, max: 20, step: 0.5, unit: 'Ом', digits: 1 },
    { key: 'r', label: 'Внутреннее сопротивление r', min: 0.5, max: 5, step: 0.5, unit: 'Ом', digits: 1 },
  ],
  Scene,
};