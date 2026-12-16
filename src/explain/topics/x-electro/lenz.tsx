import { Arrow, C, fadeIn, Readout, Stage } from '../../kit';
import { MathText } from '../../math';
import type { Explainer, SceneProps } from '../../types';
import { smooth, smoothRate, Txt } from './common';

const AXIS = 118;
const COIL_X1 = 160;
const COIL_X2 = 280;
const COIL_TOP = 80;
const COIL_BOTTOM = 156;
const SLANT = 14;
const MAGNET_LEN = 80;
const MAGNET_H = 30;
const X_OUT = 90;
const X_IN = 215;
const MOVE_FROM = 0.4;
const MOVE_TIME = 4;
const G = { x: 220, y: 248, r: 34 };
const FLUX_CENTER = 165;
const FLUX_WIDTH = 25;
const THRESHOLD = 0.12;

function motion(free: boolean, anim: number, t: number, speed: number) {
  if (free) {
    const w = (speed * 2 * Math.PI) / 4.5;
    return { x: 160 - 70 * Math.cos(w * t), v: 70 * w * Math.sin(w * t) };
  }
  if (anim === 0) return { x: X_OUT, v: 0 };
  const u = (t - MOVE_FROM) / MOVE_TIME;
  const span = X_IN - X_OUT;
  const rate = u > 0 && u < 1 ? (span * smoothRate(u)) / MOVE_TIME : 0;
  if (anim === 2) return { x: X_IN - span * smooth(u), v: -rate };
  return { x: X_OUT + span * smooth(u), v: rate };
}

function Scene({ params, t, beat }: SceneProps) {
  const { s, N, sp, anim, bind, poles } = params;
  const free = beat === null;
  const { x: xl, v } = motion(free, anim, t, sp);

  const f = 1 / (1 + Math.exp(-(xl - FLUX_CENTER) / FLUX_WIDTH));
  const df = (f * (1 - f)) / FLUX_WIDTH;
  const emf = -s * N * df * v;
  const active = Math.abs(emf) > THRESHOLD;
  const sense = active ? (emf > 0 ? 1 : -1) : 0;
  const angle = 50 * Math.tanh(emf / 3);

  const showB = free || bind > 0;
  const showPoles = free || poles > 0;
  const aB = showB ? (free ? 1 : fadeIn(t, 0, 0.5)) : 0;
  const aPoles = showPoles ? (free ? 1 : fadeIn(t, 0.3, 0.5)) : 0;

  const pitch = (COIL_X2 - COIL_X1 - SLANT) / (N - 1);
  const xs = Array.from({ length: N }, (_, i) => COIL_X1 + i * pitch);
  const arrowIdx = Array.from(new Set([0, Math.floor((N - 1) / 2), N - 1]));

  const needle = (angle * Math.PI) / 180;
  const nx = G.x + 29 * Math.sin(needle);
  const ny = G.y - 29 * Math.cos(needle);

  const cur = sense;
  const front = (x: number, a: number, b: number) => ({
    x1: x + SLANT * a,
    y1: COIL_BOTTOM - (COIL_BOTTOM - COIL_TOP) * a,
    x2: x + SLANT * b,
    y2: COIL_BOTTOM - (COIL_BOTTOM - COIL_TOP) * b,
  });
  const dirFlip = cur > 0;

  const magnetX = xl - MAGNET_LEN;
  const leftIsS = s > 0;
  const bRight = s > 0;
  const half = (label: string, color: string, x: number) => (
    <g>
      <rect x={x} y={AXIS - MAGNET_H / 2} width={MAGNET_LEN / 2} height={MAGNET_H} fill={color} />
      <text x={x + MAGNET_LEN / 4} y={AXIS + 6} textAnchor="middle" fill="#fff" fontSize={18} fontWeight={800} style={{ fontFamily: 'Nunito, system-ui' }}>
        {label}
      </text>
    </g>
  );

  const phiText = !active ? 'не меняется' : v > 0 ? 'растёт' : 'убывает';
  const bIndText = !active ? '—' : cur < 0 ? 'влево ←' : 'вправо →';

  return (
    <Stage label="Магнит и катушка с гальванометром">
      <Txt x={14} y={26} size={15}>
        Правило Ленца
      </Txt>
      {showB && (
        <g opacity={aB}>
          <MathText x={14} y={46} size={13} color={C.ink2} tex={"B_{инд}\\ \\text{противодействует}\\ \\Delta\\Phi"} />
        </g>
      )}

      <g fill="none" strokeLinecap="round" stroke={C.muted} strokeWidth={2}>
        {xs.slice(0, -1).map((x, i) => (
          <line key={i} x1={x + SLANT} y1={COIL_TOP} x2={xs[i + 1]} y2={COIL_BOTTOM} />
        ))}
        <line x1={COIL_X2} y1={COIL_TOP} x2={COIL_X2} y2={COIL_BOTTOM} />
      </g>

      <g>
        <rect x={magnetX} y={AXIS - MAGNET_H / 2} width={MAGNET_LEN} height={MAGNET_H} rx={4} fill={C.paper} />
        {leftIsS ? half('S', C.volt, magnetX) : half('N', C.spark, magnetX)}
        {leftIsS ? half('N', C.spark, magnetX + MAGNET_LEN / 2) : half('S', C.volt, magnetX + MAGNET_LEN / 2)}
        <rect x={magnetX} y={AXIS - MAGNET_H / 2} width={MAGNET_LEN} height={MAGNET_H} rx={4} fill="none" stroke={C.ink} strokeWidth={2.5} />
      </g>

      <g fill="none" strokeLinecap="round" strokeLinejoin="round" stroke={C.ink2} strokeWidth={3.2}>
        {xs.map((x, i) => (
          <line key={i} x1={x} y1={COIL_BOTTOM} x2={x + SLANT} y2={COIL_TOP} />
        ))}
      </g>
      <g fill="none" strokeLinecap="round" strokeLinejoin="round" stroke={C.ink} strokeWidth={2.5}>
        <path d={`M${COIL_X1} ${COIL_BOTTOM} V${G.y} H${G.x - G.r}`} />
        <path d={`M${COIL_X2} ${COIL_BOTTOM} V${G.y} H${G.x + G.r}`} />
      </g>

      <g>
        <path d={`M${G.x - G.r} ${G.y} A${G.r} ${G.r} 0 0 1 ${G.x + G.r} ${G.y} Z`} fill={C.paper} stroke={C.ink} strokeWidth={2.5} strokeLinejoin="round" />
        {[-50, -25, 0, 25, 50].map((a) => (
          <line
            key={a}
            x1={G.x + (G.r - 6) * Math.sin((a * Math.PI) / 180)}
            y1={G.y - (G.r - 6) * Math.cos((a * Math.PI) / 180)}
            x2={G.x + (G.r - 1) * Math.sin((a * Math.PI) / 180)}
            y2={G.y - (G.r - 1) * Math.cos((a * Math.PI) / 180)}
            stroke={C.ink2}
            strokeWidth={a === 0 ? 2.5 : 1.5}
            strokeLinecap="round"
          />
        ))}
        <line x1={G.x} y1={G.y} x2={nx} y2={ny} stroke={C.spark} strokeWidth={3.5} strokeLinecap="round" />
        <circle cx={G.x} cy={G.y} r={4} fill={C.ink} />
        <Txt x={G.x} y={G.y + 20} anchor="middle" size={14} color={C.ink2}>
          G
        </Txt>
      </g>

      {active && (
        <g>
          {arrowIdx.map((i) => {
            const p = front(xs[i], 0.3, 0.64);
            return dirFlip ? (
              <Arrow key={i} x1={p.x2} y1={p.y2} x2={p.x1} y2={p.y1} color={C.volt} width={3.5} />
            ) : (
              <Arrow key={i} x1={p.x1} y1={p.y1} x2={p.x2} y2={p.y2} color={C.volt} width={3.5} />
            );
          })}
          {dirFlip ? (
            <>
              <Arrow x1={COIL_X1} y1={188} x2={COIL_X1} y2={214} color={C.volt} width={3.5} />
              <Arrow x1={COIL_X2} y1={214} x2={COIL_X2} y2={188} color={C.volt} width={3.5} />
            </>
          ) : (
            <>
              <Arrow x1={COIL_X1} y1={214} x2={COIL_X1} y2={188} color={C.volt} width={3.5} />
              <Arrow x1={COIL_X2} y1={188} x2={COIL_X2} y2={214} color={C.volt} width={3.5} />
            </>
          )}
          <MathText x={COIL_X1 - 8} y={206} anchor="end" color={C.volt} size={14} tex="I_{инд}" />
        </g>
      )}

      {Math.abs(v) > 3 && (
        <g>
          <Arrow x1={magnetX + MAGNET_LEN / 2 - Math.sign(v) * 13} y1={62} x2={magnetX + MAGNET_LEN / 2 + Math.sign(v) * 13} y2={62} color={C.ink2} width={3} />
          <MathText x={magnetX + MAGNET_LEN / 2} y={54} anchor="middle" color={C.ink2} size={14} tex="v" />
        </g>
      )}

      {showB && (
        <g opacity={aB}>
          {bRight ? <Arrow x1={192} y1={181} x2={252} y2={181} color={C.violet} width={3.5} /> : <Arrow x1={252} y1={181} x2={192} y2={181} color={C.violet} width={3.5} />}
          <MathText x={222} y={171} anchor="middle" color={C.violet} size={15} tex="B" />
        </g>
      )}
      {showB && active && (
        <g>
          {cur < 0 ? <Arrow x1={252} y1={205} x2={192} y2={205} color={C.ok} width={3.5} /> : <Arrow x1={192} y1={205} x2={252} y2={205} color={C.ok} width={3.5} />}
          <MathText x={222} y={193} anchor="middle" color={C.ok} size={15} tex="B_{инд}" />
        </g>
      )}

      {showPoles && active && (
        <g opacity={aPoles}>
          {[
            { x: 136, letter: cur < 0 ? 'N' : 'S' },
            { x: 304, letter: cur < 0 ? 'S' : 'N' },
          ].map((p) => (
            <g key={p.x}>
              <circle cx={p.x} cy={176} r={11} fill={p.letter === 'N' ? C.spark : C.volt} stroke={C.ink} strokeWidth={2} />
              <text x={p.x} y={181.5} textAnchor="middle" fill="#fff" fontSize={14} fontWeight={800} style={{ fontFamily: 'Nunito, system-ui' }}>
                {p.letter}
              </text>
            </g>
          ))}
        </g>
      )}

      {free && (
        <>
          <Readout x={14} y={254}>
            Φ: {phiText}
          </Readout>
          <Readout x={14} y={272} color={C.ink2}>
            N = {N} витков
          </Readout>
        </>
      )}
      {free && (
        <MathText x={346} y={290} anchor="end" size={13} color={C.ok} tex={`B_{инд}:\\ ${bIndText === '—' ? '\\text{—}' : bIndText}`} />
      )}
    </Stage>
  );
}

const ON = { anim: 1, bind: 1, poles: 1 };

export const lenz: Explainer = {
  id: 'x-lenz',
  grade: 'X',
  theme: 5,
  title: 'Правило Ленца',
  initial: { s: 1, N: 5, sp: 1, ...ON },
  glossary: {
    N: { name: 'число витков катушки' },
    Φ: { name: 'магнитный поток через контур', unit: 'Вб' },
    Φ_1: { name: 'поток в начальный момент', unit: 'Вб' },
    Φ_2: { name: 'поток в конечный момент', unit: 'Вб' },
    B_инд: { name: 'магнитная индукция индукционного тока', unit: 'Тл' },
    I_инд: { name: 'индукционный ток в катушке', unit: 'А' },
    Δ: { name: 'изменение величины' },
    s: { name: 'какой полюс магнита ближе к катушке (+1 — север N, −1 — юг S)' },
  },
  beats: [
    {
      chapter: 'явление',
      caption: 'Замкнутая катушка и гальванометр. Магнит стоит снаружи — поток через витки не меняется, тока нет.',
      params: { s: 1, N: 5, sp: 1, anim: 0, bind: 0, poles: 0 },
    },
    {
      chapter: 'явление',
      caption: 'Вдвигаем магнит в катушку — стрелка дрогнула: появился индукционный ток. Ток есть только при движении.',
      params: { s: 1, N: 5, sp: 1, anim: 1, bind: 0, poles: 0 },
    },
    {
      chapter: 'просто',
      caption: 'Поток Φ через витки растёт — индукционный ток создаёт поле B_инд, направленное против внешнего поля магнита.',
      params: { s: 1, N: 5, sp: 1, anim: 1, bind: 1, poles: 0 },
    },
    {
      chapter: 'просто',
      caption: 'Ближний конец катушки становится полюсом, который отталкивает подносимый полюс — так поле «мешает» менять поток.',
      params: { s: 1, N: 5, sp: 1, anim: 1, bind: 1, poles: 1 },
    },
    {
      chapter: 'просто',
      caption: 'Вытаскиваем магнит — поток убывает, ток и стрелка меняют направление: система снова противится изменению Φ.',
      params: { s: 1, N: 5, sp: 1, anim: 2, bind: 1, poles: 1 },
    },
    {
      chapter: 'формула',
      kind: 'formula',
      caption: 'Закон электромагнитной индукции Фарадея связывает ЭДС в контуре с скоростью изменения потока.',
      formula: '|\\emf| = N\\dfrac{|\\Delta\\Phi|}{\\Delta t}',
      hl: ['N', 'Φ'],
      params: { s: 1, N: 5, sp: 1, ...ON },
    },
    {
      chapter: 'формула',
      kind: 'formula',
      caption: 'Правило Ленца: индукционный ток и его поле всегда противодействуют изменению потока.',
      formula: '\\Delta\\Phi = \\Phi_2 - \\Phi_1',
      hl: ['Φ', 'Φ_1', 'Φ_2'],
      params: { s: 1, N: 5, sp: 1, ...ON },
    },
    {
      chapter: 'пример',
      kind: 'example',
      caption: 'Через катушку из 100 витков за 0,20 с поток уменьшился на 4·10⁻⁴ Вб. Оценим |ЭДС|.',
      given: ['N = 100', '\\Delta\\Phi = -4 \\cdot 10^{-4}\\ \\text{Вб}', '\\Delta t = 0{,}20\\ \\text{с}'],
      steps: [
        '|\\emf| = N|\\Delta\\Phi/\\Delta t|',
        '|\\emf| = 100 \\cdot 4 \\cdot 10^{-4} / 0{,}20',
        '|\\emf| = 0{,}20\\ \\text{В}',
      ],
      params: { s: 1, N: 8, sp: 2, ...ON, anim: 2 },
    },
    {
      chapter: 'главное',
      kind: 'summary',
      caption: 'Правило Ленца — главное.',
      points: [
        'Индукционный ток возникает при изменении магнитного потока Φ через контур.',
        'Индукционный ток направлен так, чтобы противодействовать изменению Φ (правило Ленца).',
        '$|\\emf| = N|\\Delta\\Phi/\\Delta t|$ — быстрее меняется поток, больше ЭДС.',
        'Больше витков N — больше индукционная ЭДС при том же ΔΦ.',
      ],
      params: { s: -1, N: 5, sp: 1, ...ON },
    },
  ],
  quiz: [
    {
      q: 'Магнит покоится внутри катушки. Индукционный ток…',
      options: ['Течёт постоянно', 'Равен нулю', 'Максимален'],
      correct: 1,
      why: 'Нужно изменение потока $\\Phi$. Пока магнит и контур не движутся, $\\Delta\\Phi/\\Delta t = 0$.',
    },
    {
      q: 'Магнит втягивают в катушку быстрее. При том же N |ЭДС|…',
      options: ['Меньше', 'Больше', 'Не зависит от скорости'],
      correct: 1,
      why: '$|\\emf| = N|\\Delta\\Phi/\\Delta t|$: при той же $\\Delta\\Phi$ меньшее $\\Delta t$ даёт большую ЭДС.',
    },
    {
      q: 'Поток через витки увеличивается. Направление B_инд…',
      options: ['Совпадает с B магнита', 'Противоположно B магнита', 'Всегда ноль'],
      correct: 1,
      why: 'По правилу Ленца индукционное поле противодействует росту потока — направлено против внешнего B.',
    },
  ],
  controls: [
    { key: 'sp', label: 'Скорость магнита', min: 0.5, max: 2, step: 0.25, unit: '×', digits: 2 },
    { key: 'N', label: 'Число витков $N$', min: 3, max: 8, step: 1, digits: 0 },
    { key: 's', label: 'Полюс к катушке (1 — N, −1 — S)', min: -1, max: 1, step: 2, digits: 0 },
  ],
  Scene,
};