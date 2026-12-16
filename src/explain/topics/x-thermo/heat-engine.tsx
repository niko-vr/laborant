import { Arrow, C, fadeIn, Graph, Label, num, Stage } from '../../kit';
import { MathText } from '../../math';
import type { Explainer, SceneProps } from '../../types';
import { makeMols, mix, molU, useAccum, useSmooth } from './common';

const MOLS = makeMols(9, 8);
const WALL_X = 16;
const CY0 = 118;
const CY1 = 182;
const PER_V = 32;
const R = 4.2;
const GX = 208;
const GY = 56;
const GW = 128;
const GH = 124;
const PERIOD = 8;
const CYM = (CY0 + CY1) / 2;

function Scene({ params, t, beat }: SceneProps) {
  const free = beat === null;
  const on = (flag: number) => free || flag > 0;
  const pop = (flag: number) => (free ? 1 : flag > 0 ? fadeIn(t, 0.05, 0.45) : 0);

  const r = useSmooth(params.r, t, 0.3);
  const k = useSmooth(params.k, t, 0.3);
  const ph = useAccum(t, 4 / PERIOD);
  const idx = Math.floor(ph) % 4;
  const f = ph - Math.floor(ph);
  const p = idx === 0 ? 1 + (r - 1) * f : idx === 2 ? r - (r - 1) * f : idx === 1 ? r : 1;
  const V = idx === 1 ? 1 + (k - 1) * f : idx === 3 ? k - (k - 1) * f : idx === 0 ? 1 : k;
  const T = p * V;

  const pX = WALL_X + PER_V * V;
  const lx = Math.max(16, pX - WALL_X - 2 * R);
  const ly = CY1 - CY0 - 2 * R;
  const vPx = 36 * Math.sqrt(T);
  const px = useAccum(t, vPx / lx);
  const py = useAccum(t, vPx / ly);
  const col = mix(C.volt, C.spark, (T - 1) / 4);

  const hotStroke = idx <= 1;
  const showQ1 = on(params.hot) && (free ? hotStroke : true);
  const showQ2 = on(params.cold) && (free ? !hotStroke : true);
  const showA = on(params.work) && (free ? idx === 1 : true);

  const GXM = k * 1.35;
  const GYM = r * 1.35;
  const gx = (v: number) => GX + (v / GXM) * GW;
  const gy = (v: number) => GY + GH - (v / GYM) * GH;
  const loop: [number, number][] = [
    [1, 1],
    [1, r],
    [k, r],
    [k, 1],
    [1, 1],
  ];

  const q1 = 1.5 * (r - 1) + 2.5 * r * (k - 1);
  const w = (r - 1) * (k - 1);
  const q2 = q1 - w;

  return (
    <Stage label="Тепловой двигатель: нагреватель, рабочее тело, холодильник">
      {on(params.eq) && (
        <g opacity={pop(params.eq)}>
          <MathText halo x={14} y={22} size={16} tex={'A = Q_1 - Q_2'} />
        </g>
      )}

      <rect x={WALL_X} y={36} width={148} height={46} rx={8} fill={mix(C.spark, C.paper, 0.78)} stroke={C.spark} strokeWidth={2.5} />
      <Label x={WALL_X + 74} y={on(params.labels) ? 56 : 64} anchor="middle" size={13} color={C.spark}>
        Нагреватель
      </Label>
      {on(params.labels) && <MathText x={WALL_X + 74} y={74} anchor="middle" size={13} color={C.spark} tex="T_1" />}

      <rect x={WALL_X} y={214} width={148} height={46} rx={8} fill={C.water} stroke={C.volt} strokeWidth={2.5} />
      <Label x={WALL_X + 74} y={on(params.labels) ? 234 : 242} anchor="middle" size={13} color={C.volt}>
        Холодильник
      </Label>
      {on(params.labels) && <MathText x={WALL_X + 74} y={252} anchor="middle" size={13} color={C.volt} tex="T_2" />}

      <rect x={WALL_X} y={CY0} width={pX - WALL_X} height={CY1 - CY0} fill={C.paper} />
      <clipPath id="x-engine-clip">
        <rect x={WALL_X + 1} y={CY0 + 1} width={Math.max(pX - WALL_X - 2, 1)} height={CY1 - CY0 - 2} />
      </clipPath>
      <g clipPath="url(#x-engine-clip)">
        {MOLS.map((m, i) => {
          const [ux, uy] = molU(m, px, py);
          return <circle key={i} cx={WALL_X + R + ux * lx} cy={CY0 + R + uy * ly} r={R} fill={col} stroke={C.ink} strokeWidth={1.4} />;
        })}
      </g>
      <path d={`M${WALL_X + 150} ${CY0} H${WALL_X} V${CY1} H${WALL_X + 150}`} fill="none" stroke={C.ink} strokeWidth={3.5} strokeLinecap="round" strokeLinejoin="round" />
      <rect x={pX} y={CY0 - 2} width={8} height={CY1 - CY0 + 4} rx={2} fill={C.table} stroke={C.ink} strokeWidth={2.5} />
      <line x1={pX + 8} y1={CYM} x2={168} y2={CYM} stroke={C.ink} strokeWidth={3} strokeLinecap="round" />
      <rect x={166} y={CYM - 12} width={7} height={24} rx={3} fill={C.ink2} />

      {showQ1 && (
        <g opacity={free ? 1 : pop(params.hot)}>
          <Arrow x1={52} y1={86} x2={52} y2={110} color={C.spark} width={3.5} />
          <Arrow x1={84} y1={86} x2={84} y2={110} color={C.spark} width={3.5} />
          <MathText x={96} y={104} size={14} color={C.spark} tex="Q_1" />
        </g>
      )}
      {showQ2 && (
        <g opacity={free ? 1 : pop(params.cold)}>
          <Arrow x1={52} y1={190} x2={52} y2={208} color={C.volt} width={3.5} />
          <Arrow x1={84} y1={190} x2={84} y2={208} color={C.volt} width={3.5} />
          <MathText x={96} y={204} size={14} color={C.volt} tex="Q_2" />
        </g>
      )}
      {showA && (
        <g opacity={free ? 1 : pop(params.work)}>
          <Arrow x1={176} y1={CYM} x2={200} y2={CYM} color={C.ok} width={4} />
          <MathText x={188} y={CYM - 8} anchor="middle" size={15} color={C.ok} tex="A" />
        </g>
      )}

      {on(params.graph) && (
        <g opacity={pop(params.graph)}>
          <Graph x={GX} y={GY} w={GW} h={GH} xMax={GXM} yMin={0} yMax={GYM} xLabel="" yLabel="" series={[{ points: loop, color: C.violet }]} />
          <MathText x={GX + 8} y={GY - 6} size={12} color={C.ink2} tex="p" />
          <MathText x={GX + GW - 2} y={GY + GH + 14} size={12} anchor="end" color={C.ink2} tex="V" />
          {on(params.area) && <polygon points={loop.map(([a, b]) => `${gx(a)},${gy(b)}`).join(' ')} fill={C.ok} opacity={0.28 * pop(params.area)} />}
          {[
            ['1', 1, 1, -14, 16],
            ['2', 1, r, -18, -14],
            ['3', k, r, 10, -14],
            ['4', k, 1, 8, 16],
          ].map(([name, a, b, dx, dy]) => (
            <Label key={String(name)} x={gx(Number(a)) + Number(dx)} y={gy(Number(b)) + Number(dy)} size={11} color={C.ink2}>
              {name}
            </Label>
          ))}
          <circle cx={gx(V)} cy={gy(p)} r={5.5} fill={col} stroke={C.ink} strokeWidth={2} />
        </g>
      )}

      {free && (
        <g>
          <MathText x={GX} y={214} size={12} color={C.ink2} tex={"\\text{в ед. } p_1 V_1"} />
          <MathText x={GX} y={234} size={14} color={C.spark} tex={`Q_1 = ${num(q1, 1)}`} />
          <MathText x={GX} y={254} size={14} color={C.volt} tex={`Q_2 = ${num(q2, 1)}`} />
          <MathText x={GX} y={274} size={14} color={C.ok} tex={`A = ${num(w, 1)}`} />
        </g>
      )}
    </Stage>
  );
}

const OFF = { hot: 0, cold: 0, work: 0, graph: 0, area: 0, eq: 0, labels: 0 };
const ON = { hot: 1, cold: 1, work: 1, graph: 1, area: 1, eq: 1, labels: 1 };

export const heatEngine: Explainer = {
  id: 'x-heat-engine',
  grade: 'X',
  theme: 2,
  title: 'Принцип действия тепловых двигателей',
  initial: { r: 2, k: 2, ...ON },
  glossary: {
    A: { name: 'работа газа за один цикл', unit: 'Дж' },
    Q_1: { name: 'теплота, полученная от нагревателя', unit: 'Дж' },
    Q_2: { name: 'теплота, отданная холодильнику', unit: 'Дж' },
    p: { name: 'давление рабочего тела', unit: 'Па' },
    V: { name: 'объём рабочего тела', unit: 'м³' },
    T_1: { name: 'температура нагревателя', unit: 'К' },
    T_2: { name: 'температура холодильника', unit: 'К' },
    p_1: { name: 'давление в начале цикла', unit: 'Па' },
    V_1: { name: 'объём в начале цикла', unit: 'м³' },
  },
  beats: [
    {
      chapter: 'явление',
      caption: 'Тепловой двигатель: горячий нагреватель, газ в цилиндре и холодный холодильник.',
      params: { r: 2, k: 2, ...OFF },
    },
    {
      chapter: 'явление',
      caption: 'Поршень сам ходит туда-сюда. Машина работает кругами: нагрев, расширение, охлаждение, сжатие.',
      params: { r: 2, k: 2, ...OFF },
    },
    {
      chapter: 'просто',
      caption: 'Нагреватель отдаёт газу теплоту. Газ горячее и сильнее давит на поршень — как пар приподнимает крышку.',
      params: { r: 2.4, k: 2, ...OFF, hot: 1, labels: 1, graph: 1 },
    },
    {
      chapter: 'просто',
      caption: 'Расширяясь, газ толкает поршень и совершает работу. Именно она крутит вал машины.',
      params: { r: 2.4, k: 2, ...OFF, hot: 1, labels: 1, graph: 1, work: 1 },
    },
    {
      chapter: 'просто',
      caption: 'Чтобы поршень вернулся, газ остывает и отдаёт часть теплоты холодильнику. Без холода цикл не замкнётся.',
      params: { r: 2.4, k: 2, ...OFF, hot: 1, cold: 1, labels: 1, graph: 1, work: 1, area: 1 },
    },
    {
      chapter: 'формула',
      kind: 'formula',
      caption: 'За цикл полезная работа равна теплоте от нагревателя минус теплота, отданная холодильнику.',
      formula: 'A = Q_1 - Q_2',
      hl: ['A', 'Q_1', 'Q_2'],
      params: { r: 2, k: 2, ...ON },
    },
    {
      chapter: 'формула',
      kind: 'formula',
      caption: 'К концу цикла энергия газа прежняя. Вся полученная теплота ушла в работу и в холодильник.',
      formula: 'Q_1 = A + Q_2',
      hl: ['Q_1'],
      params: { r: 2, k: 2, ...ON },
    },
    {
      chapter: 'пример',
      kind: 'example',
      caption: 'Двигатель получил теплоту от нагревателя и отдал часть холодильнику. Найдём работу за цикл.',
      given: ['Q_1 = 800\\ Дж', 'Q_2 = 600\\ Дж'],
      steps: ['A = Q_1 - Q_2', 'A = 800 - 600', 'A = 200\\ Дж'],
      params: { r: 2, k: 2, ...ON },
    },
    {
      chapter: 'главное',
      kind: 'summary',
      caption: 'Запомни, как тепловой двигатель получает работу.',
      points: [
        'Двигатель берёт теплоту у горячего тела и часть отдаёт холодному.',
        'За цикл $A = Q_1 - Q_2$. На графике $p$–$V$ это площадь цикла.',
        'Холодильник обязателен: без отдачи теплоты поршень не вернётся.',
        'Всю теплоту в работу превратить нельзя: $Q_2$ больше нуля.',
      ],
      params: { r: 2.2, k: 2.2, ...ON },
    },
  ],
  quiz: [
    {
      q: 'Зачем тепловому двигателю холодильник?',
      options: ['Чтобы газ стал ещё горячее', 'Чтобы отдать часть теплоты и замкнуть цикл', 'Чтобы увеличить теплоту от нагревателя'],
      correct: 1,
      why: 'После расширения газ надо остудить и сжать. Отданная теплота $Q_2$ уходит холодильнику, и только разность $Q_1 - Q_2$ становится работой.',
    },
    {
      q: 'Теплоту от нагревателя оставили прежней, а холодильнику отдают больше. Что с работой за цикл?',
      options: ['Вырастет', 'Уменьшится', 'Не изменится'],
      correct: 1,
      why: '$A = Q_1 - Q_2$. Больше отдали холодильнику — меньше осталось на работу.',
    },
    {
      q: 'За цикл двигатель получил 500 Дж и отдал холодильнику 350 Дж. Какая работа?',
      options: ['850 Дж', '150 Дж', '350 Дж'],
      correct: 1,
      why: '$A = Q_1 - Q_2 = 500 - 350 = 150$ Дж.',
    },
  ],
  controls: [
    { key: 'r', label: 'Нагрев при постоянном V: p₂/p₁', min: 1.5, max: 4, step: 0.1, digits: 1 },
    { key: 'k', label: 'Расширение при постоянном p: V₂/V₁', min: 1.5, max: 3, step: 0.1, digits: 1 },
  ],
  Scene,
};
