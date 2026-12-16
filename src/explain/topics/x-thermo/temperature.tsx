import { Arrow, C, fadeIn, Graph, num, Stage } from '../../kit';
import { MathText } from '../../math';
import type { Explainer, SceneProps } from '../../types';
import { clamp, ease, makeMols, mix, molU, useAccum, useSmooth } from './common';

const MOLS = makeMols(22, 5);
const BX = 14;
const BY = 58;
const BW = 176;
const BH = 168;
const R = 5.5;
const K_B = 1.380649e-23;
const TUBE_X = 206;
const TUBE_TOP = 70;
const TUBE_H = 148;
const T_MAX = 700;
const E_SLOPE = 1.5 * K_B * 1e21;
const GX = 248;
const GY = 86;
const GW = 96;
const GH = 118;
const E_MAX = 15;

const dTri = (p: number) => (((p % 2) + 2) % 2 < 1 ? -1 : 1);

function Scene({ params, t, beat }: SceneProps) {
  const free = beat === null;
  const on = (flag: number) => free || flag > 0;
  const pop = (flag: number) => (free ? 1 : flag > 0 ? fadeIn(t, 0.05, 0.45) : 0);

  const ramp = 200 + 200 * ease((t - 0.2) / 1.8);
  const target = !free && params.demo > 0 ? ramp : params.T;
  const T = useSmooth(target, t, 0.35);
  const mass = params.M;
  const vkv = 157.93 * Math.sqrt(T / mass);
  const vPx = 0.174 * vkv;
  const lx = BW - 2 * R;
  const ly = BH - 2 * R;
  const px = useAccum(t, vPx / lx);
  const py = useAccum(t, vPx / ly);
  const col = mix(C.volt, C.spark, (T - 100) / 500);
  const ek = E_SLOPE * T;
  const fillH = TUBE_H * clamp(T / T_MAX, 0, 1);
  const speedLaw = !free && params.eq2 > 0;
  const showFormula = free || params.eq > 0 || params.eq2 > 0;

  const gx = (v: number) => GX + (v / T_MAX) * GW;
  const gy = (v: number) => GY + GH - (v / E_MAX) * GH;

  return (
    <Stage label="Молекулы газа при разной температуре">
      {showFormula && (
        <g opacity={free ? 1 : pop(speedLaw ? params.eq2 : params.eq)}>
          <MathText
            x={14}
            y={28}
            size={16}
            tex={speedLaw ? 'v_{кв} = \\sqrt{\\frac{3kT}{m_0}}' : '\\bar{E}_к = \\frac{3}{2} k T'}
          />
        </g>
      )}

      <rect x={BX} y={BY} width={BW} height={BH} rx={6} fill={C.paper} stroke={C.ink} strokeWidth={3.5} />
      <clipPath id="x-temp-clip">
        <rect x={BX + 2} y={BY + 2} width={BW - 4} height={BH - 4} />
      </clipPath>
      <g clipPath="url(#x-temp-clip)">
        {MOLS.map((m, i) => {
          const [ux, uy] = molU(m, px, py);
          const x = BX + R + ux * lx;
          const y = BY + R + uy * ly;
          const dx = m.ax * dTri(m.ox + m.ax * px);
          const dy = m.ay * dTri(m.oy + m.ay * py);
          const len = Math.hypot(dx, dy) || 1;
          const reach = clamp(7 + vPx * 0.09, 8, 26);
          return (
            <g key={i}>
              {i < 5 && on(params.arrows) && (
                <Arrow x1={x} y1={y} x2={x + (dx / len) * reach} y2={y + (dy / len) * reach} color={C.ink2} width={2} />
              )}
              <circle cx={x} cy={y} r={R} fill={col} stroke={C.ink} strokeWidth={1.5} />
            </g>
          );
        })}
      </g>

      <rect x={TUBE_X} y={TUBE_TOP} width={14} height={TUBE_H} rx={7} fill={C.paper} stroke={C.ink} strokeWidth={2.5} />
      <circle cx={TUBE_X + 7} cy={TUBE_TOP + TUBE_H + 10} r={12} fill={col} stroke={C.ink} strokeWidth={2.5} />
      <rect x={TUBE_X + 3.5} y={TUBE_TOP + TUBE_H - fillH + 4} width={7} height={fillH + 4} fill={col} />
      {[0.25, 0.5, 0.75].map((k) => (
        <line key={k} x1={TUBE_X + 14} x2={TUBE_X + 20} y1={TUBE_TOP + TUBE_H * (1 - k)} y2={TUBE_TOP + TUBE_H * (1 - k)} stroke={C.ink2} strokeWidth={1.5} strokeLinecap="round" />
      ))}
      <MathText x={TUBE_X + 7} y={TUBE_TOP - 8} anchor="middle" size={13} color={C.ink2} tex="T" />

      {on(params.graph) && (
        <g opacity={pop(params.graph)}>
          <Graph x={GX} y={GY} w={GW} h={GH} xMax={T_MAX} yMin={0} yMax={E_MAX} xLabel="" yLabel="" series={[{ points: [[0, 0], [T_MAX, E_SLOPE * T_MAX]], color: C.violet }]} />
          <MathText x={GX + 14} y={GY + 18} size={12} color={C.violet} tex={"\\bar{E}_к"} />
          <MathText x={GX + GW + 2} y={GY + GH + 14} size={12} anchor="end" color={C.ink2} tex="T" />
          <line x1={gx(T)} x2={gx(T)} y1={gy(ek)} y2={GY + GH} stroke={C.muted} strokeDasharray="3 4" />
          <line x1={GX} x2={gx(T)} y1={gy(ek)} y2={gy(ek)} stroke={C.muted} strokeDasharray="3 4" />
          <circle cx={gx(T)} cy={gy(ek)} r={6} fill={col} stroke={C.ink} strokeWidth={2} />
        </g>
      )}

      {free && (
        <>
          <MathText x={14} y={252} size={14} tex={`T = ${num(T, 0)}\\ К`} />
          <MathText x={14} y={272} size={14} color={C.ink2} tex={`v_{кв} = ${num(vkv, 0)}\\ м/с`} />
          <MathText x={14} y={292} size={13} color={C.violet} tex={`\\bar{E}_к = ${num(ek, 2)}\\cdot 10^{-21}\\ Дж`} />
        </>
      )}
    </Stage>
  );
}

const OFF = { arrows: 0, graph: 0, eq: 0, eq2: 0, demo: 0 };
const ON = { arrows: 1, graph: 1, eq: 1, eq2: 0, demo: 0 };

export const temperature: Explainer = {
  id: 'x-temperature',
  grade: 'X',
  theme: 1,
  title: 'Температура – мера средней кинетической энергии теплового движения частиц вещества',
  initial: { T: 300, M: 28, ...ON },
  glossary: {
    T: { name: 'абсолютная температура', unit: 'К' },
    k: { name: 'постоянная Больцмана ≈ 1,38·10⁻²³', unit: 'Дж/К' },
    E_к: { name: 'средняя кинетическая энергия одной молекулы', unit: 'Дж' },
    v_кв: { name: 'средняя квадратичная скорость молекулы', unit: 'м/с' },
    m_0: { name: 'масса одной молекулы', unit: 'кг' },
    M: { name: 'молярная масса газа', unit: 'г/моль' },
  },
  beats: [
    {
      chapter: 'явление',
      caption: 'В холодном газе молекулы едва ползают. Столбик термометра стоит низко.',
      params: { T: 140, M: 28, ...OFF },
    },
    {
      chapter: 'явление',
      caption: 'Нагрели тот же газ — молекулы заметались, столбик полез вверх. Цвет стал горячее.',
      params: { T: 620, M: 28, ...OFF },
    },
    {
      chapter: 'просто',
      caption: 'Температура — не «сколько тепла налили». Это насколько резво в среднем носятся частицы. Как суета на перемене.',
      params: { T: 300, M: 28, ...OFF, arrows: 1 },
    },
    {
      chapter: 'просто',
      caption: 'Температура та же, а молекулы легче. Лёгкий мяч при той же энергии летит быстрее тяжёлого.',
      params: { T: 300, M: 4, ...OFF, arrows: 1 },
    },
    {
      chapter: 'просто',
      caption: 'Энергия движения растёт ровно вместе с температурой. Вдвое горячее — вдвое больше энергия. На графике прямая из нуля.',
      params: { T: 200, M: 28, ...OFF, arrows: 1, graph: 1, demo: 1 },
    },
    {
      chapter: 'формула',
      kind: 'formula',
      caption: 'Средняя энергия хаотического движения одной молекулы прямо пропорциональна абсолютной температуре.',
      formula: '\\bar{E}_к = \\frac{3}{2} k T',
      hl: ['E_к', 'k', 'T'],
      params: { T: 400, M: 28, ...ON },
    },
    {
      chapter: 'формула',
      kind: 'formula',
      caption: 'Отсюда типичная скорость молекулы. При одной температуре лёгкая молекула быстрее тяжёлой.',
      formula: 'v_{кв} = \\sqrt{\\frac{3kT}{m_0}}',
      hl: ['v_кв', 'm_0'],
      params: { T: 300, M: 4, ...ON, eq: 0, eq2: 1 },
    },
    {
      chapter: 'пример',
      kind: 'example',
      caption: 'Воздух в комнате, триста кельвинов. Найдём среднюю энергию движения одной молекулы.',
      given: ['T = 300\\ К', 'k = 1{,}38 \\cdot 10^{-23}\\ Дж/К'],
      steps: [
        '\\bar{E}_к = \\frac{3}{2} k T',
        '\\frac{3}{2} = 1{,}5',
        'k T = 1{,}38 \\cdot 10^{-23} \\cdot 300 = 4{,}14 \\cdot 10^{-21}',
        '\\bar{E}_к = 1{,}5 \\cdot 4{,}14 \\cdot 10^{-21} = 6{,}21 \\cdot 10^{-21}\\ Дж',
      ],
      params: { T: 300, M: 28, ...ON },
    },
    {
      chapter: 'главное',
      kind: 'summary',
      caption: 'Запомни, что именно измеряет температура.',
      points: [
        'Температура — мера средней кинетической энергии хаотического движения частиц.',
        'Для идеального газа $\\bar{E}_к = \\frac{3}{2} k T$: вдвое выше $T$ — вдвое больше энергия.',
        'Абсолютный нуль, 0 К, — предел: энергия теплового движения была бы равна нулю.',
        'При одной $T$ лёгкие молекулы быстрее тяжёлых, но средняя энергия у них одинаковая.',
        'Типичная скорость: $v_{кв} = \\sqrt{\\frac{3kT}{m_0}}$.',
      ],
      params: { T: 450, M: 28, ...ON },
    },
  ],
  quiz: [
    {
      q: 'Температуру идеального газа увеличили в 2 раза. Что стало со средней кинетической энергией молекулы?',
      options: ['Не изменилась', 'Выросла в 2 раза', 'Выросла в 4 раза'],
      correct: 1,
      why: 'Средняя энергия прямо пропорциональна абсолютной температуре: $\\bar{E}_к = \\frac{3}{2} k T$.',
    },
    {
      q: 'Гелий и кислород при одной температуре. У кого средняя кинетическая энергия молекулы больше?',
      options: ['У кислорода: молекула тяжелее', 'У гелия: молекула быстрее', 'Одинаковая: она зависит только от температуры'],
      correct: 2,
      why: '$\\bar{E}_к = \\frac{3}{2} k T$ не содержит массу. Быстрее летит лёгкая молекула, а энергия в среднем та же.',
    },
    {
      q: 'Чему равна средняя кинетическая энергия молекулы при 300 К? Постоянная Больцмана 1,38·10⁻²³ Дж/К.',
      options: ['4,14·10⁻²¹ Дж', '6,21·10⁻²¹ Дж', '1,38·10⁻²¹ Дж'],
      correct: 1,
      why: '$\\bar{E}_к = \\frac{3}{2} k T = 1{,}5 \\cdot 1{,}38 \\cdot 10^{-23} \\cdot 300 = 6{,}21 \\cdot 10^{-21}$ Дж.',
    },
  ],
  controls: [
    { key: 'T', label: 'Температура T', min: 100, max: 700, step: 10, unit: 'К', digits: 0 },
    { key: 'M', label: 'Молярная масса газа M', min: 4, max: 44, step: 1, unit: 'г/моль', digits: 0 },
  ],
  Scene,
};
