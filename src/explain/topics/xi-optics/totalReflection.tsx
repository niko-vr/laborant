import { C, fadeIn, Label, num, Stage } from '../../kit';
import { MathText } from '../../math';
import type { Explainer, SceneProps } from '../../types';
import { Chevron, DEG, Halo, Ray, type Pt, type Rect, type Seg } from './common';

const OX = 180;
const OY = 150;
const TOP = 46;
const BOT = 250;
const LEN = 100;
const SPEED = 110;
const NAIR = 1;
const W2 = 180;

const tint = (n: number) => Math.max(0, Math.min(0.75, (n - 1) * 0.62));
const fmt = (n: number) => n.toFixed(2).replace(/0$/, '').replace('.', ',');
const deg = (v: number, digits = 1) => v.toFixed(digits).replace('.', ',');

const FIB: Rect = { x0: 0, y0: 60, x1: 360, y1: 240 };
const FX0 = 16;
const FX1 = 344;
const FTOP = 108;
const FBOT = 192;

const ON = { crit: 1, eq: 1, hint: 1 };

function fiberPath(wallAlpha: number): Pt[] {
  const phi = (90 - wallAlpha) * DEG;
  const pts: Pt[] = [[FX0, OY]];
  let x = FX0;
  let y = OY;
  let dir = -1;
  while (x < FX1) {
    const wall = dir < 0 ? FTOP : FBOT;
    const dx = Math.abs(wall - y) / Math.tan(phi);
    if (x + dx >= FX1) {
      pts.push([FX1, y + dir * Math.tan(phi) * (FX1 - x)]);
      break;
    }
    x += dx;
    y = wall;
    pts.push([x, y]);
    dir = -dir;
  }
  return pts;
}

function Scene({ params, t, beat }: SceneProps) {
  const free = beat === null;
  const n = params.n;
  const fiber = free ? params.fiber : params.fiber;
  const alphaC = Math.asin(NAIR / n);
  const alpha = params.alpha * DEG;
  const s2 = (n * Math.sin(alpha)) / NAIR;
  const tir = s2 >= 1;
  const beta = tir ? Math.PI / 2 : Math.asin(s2);
  const fib = fiber;
  const board = 1 - fib;

  const src: Pt = [OX - LEN * Math.sin(alpha), OY + LEN * Math.cos(alpha)];
  const refr: Pt = [OX + LEN * Math.sin(beta), OY - LEN * Math.cos(beta)];
  const refl: Pt = [OX + LEN * Math.sin(alpha), OY + LEN * Math.cos(alpha)];
  const crit: Pt = [OX - LEN * Math.sin(alphaC), OY + LEN * Math.cos(alphaC)];

  const reflectance = tir ? 1 : Math.min(0.95, 0.1 + 0.85 * Math.pow(alpha / alphaC, 6));
  const showCrit = free || params.crit > 0;
  const showEq = free || params.eq > 0;
  const showHint = free || params.hint > 0;
  const showAngles = params.alpha > 1.5;

  const cycle = (2 * LEN) / SPEED + 0.7;
  const dotAt = (age: number): Pt | null => {
    const u = (((t - age) % cycle) + cycle) % cycle;
    const k = (u * SPEED) / LEN;
    if (k < 1) return [src[0] + (OX - src[0]) * k, src[1] + (OY - src[1]) * k];
    if (k < 2) {
      const e = tir ? refl : refr;
      return [OX + (e[0] - OX) * (k - 1), OY + (e[1] - OY) * (k - 1)];
    }
    return null;
  };

  const fpath = fiberPath(params.alpha);
  const segs: Seg[] = [];
  for (let i = 0; i < fpath.length - 1; i += 1) segs.push({ a: fpath[i], b: fpath[i + 1] });
  const flen = segs.reduce((acc, s) => acc + Math.hypot(s.b[0] - s.a[0], s.b[1] - s.a[1]), 0);
  const fu = ((t * SPEED * 1.1) % (flen + 90)) / flen;
  const fprog = Math.min(1, fu);
  const headLen = fprog * flen;
  let head: Pt = fpath[0];
  {
    let acc = 0;
    for (const s of segs) {
      const l = Math.hypot(s.b[0] - s.a[0], s.b[1] - s.a[1]);
      if (acc + l >= headLen) {
        const k = (headLen - acc) / l;
        head = [s.a[0] + (s.b[0] - s.a[0]) * k, s.a[1] + (s.b[1] - s.a[1]) * k];
        break;
      }
      acc += l;
    }
  }

  const outer = (a: number) => Math.min(a + 0.5, 1.15);
  const arcPath = (r: number, a: number, below: boolean) => {
    const s = below ? 1 : -1;
    return `M${OX} ${OY + s * r} A${r} ${r} 0 0 1 ${OX + (below ? -1 : 1) * r * Math.sin(a)} ${OY + s * r * Math.cos(a)}`;
  };

  const status = tir ? 'полное отражение — свет не выходит из стекла' : 'часть света преломляется, часть отражается';
  const acDeg = alphaC / DEG;

  return (
    <Stage label="Полное отражение на границе стекло — воздух">
      <g opacity={board}>
        <rect x={6} y={TOP} width={348} height={OY - TOP} fill={C.water} fillOpacity={tint(NAIR)} />
        <rect x={6} y={OY} width={348} height={BOT - OY} fill={C.water} fillOpacity={tint(n)} />
        <rect x={6} y={TOP} width={348} height={BOT - TOP} fill="none" stroke={C.line} strokeWidth={2} rx={6} />
        <line x1={6} y1={OY} x2={354} y2={OY} stroke={C.ink2} strokeWidth={2} />
        <line x1={OX} y1={TOP + 4} x2={OX} y2={BOT - 4} stroke={C.ink2} strokeWidth={1.6} strokeDasharray="6 5" />
        <Halo x={OX + 6} y={TOP + 16} size={11} weight={700} color={C.ink2}>
          нормаль
        </Halo>
        <MathText x={348} y={TOP + 20} anchor="end" size={14} tex={`n_2 = ${fmt(NAIR)}`} />
        <Label x={348} y={TOP + 36} size={12} color={C.ink2} anchor="end" weight={700}>
          воздух
        </Label>
        <MathText x={348} y={BOT - 24} anchor="end" size={14} tex={`n_1 = ${fmt(n)}`} />
        <Label x={348} y={BOT - 8} size={12} color={C.ink2} anchor="end" weight={700}>
          {Math.abs(n - 1.5) < 0.02 ? 'стекло' : Math.abs(n - 1.33) < 0.02 ? 'вода' : Math.abs(n - 2.42) < 0.03 ? 'алмаз' : 'среда'}
        </Label>

        {showCrit && (
          <g opacity={free ? 1 : fadeIn(t, 0.1, 0.6)}>
            <line x1={OX} y1={OY} x2={crit[0]} y2={crit[1]} stroke={C.violet} strokeWidth={2.2} strokeDasharray="6 5" strokeLinecap="round" />
            <path d={arcPath(52, alphaC, true)} fill="none" stroke={C.violet} strokeWidth={2.4} strokeLinecap="round" />
            <MathText x={OX - 56 * Math.sin(alphaC / 2) - 6} y={OY + 56 * Math.cos(alphaC / 2) + 18} anchor="end" size={13} color={C.violet} tex={'\\alpha_{пр}'} />
          </g>
        )}

        <g opacity={tir ? 0 : Math.max(0.28, 1 - reflectance)}>
          <line x1={OX} y1={OY} x2={refr[0]} y2={refr[1]} stroke={C.spark} strokeWidth={3.2} strokeLinecap="round" />
          <Chevron a={[OX, OY]} b={refr} color={C.spark} />
        </g>
        <g opacity={tir ? 1 : Math.max(0.2, reflectance)}>
          <line x1={OX} y1={OY} x2={refl[0]} y2={refl[1]} stroke={C.spark} strokeWidth={tir ? 3.2 : 2.4} strokeLinecap="round" />
          <Chevron a={[OX, OY]} b={refl} color={C.spark} />
        </g>
        <line x1={src[0]} y1={src[1]} x2={OX} y2={OY} stroke={C.spark} strokeWidth={3.2} strokeLinecap="round" />
        <Chevron a={src} b={[OX, OY]} color={C.spark} />
        <circle cx={OX} cy={OY} r={4} fill={C.ink} />

        {[0.2, 0.13, 0.065, 0].map((age, i) => {
          const d = dotAt(age);
          if (!d) return null;
          return <circle key={i} cx={d[0]} cy={d[1]} r={i === 3 ? 6.2 : 3 + i} fill={C.lamp} stroke={i === 3 ? C.ink : 'none'} strokeWidth={1.8} opacity={i === 3 ? 1 : 0.28 + i * 0.12} />;
        })}

        {showAngles && (
          <g>
            <path d={arcPath(40, alpha, true)} fill="none" stroke={C.volt} strokeWidth={2.6} strokeLinecap="round" />
            <MathText x={OX - 62 * Math.sin(outer(alpha)) - 2} y={OY + 62 * Math.cos(outer(alpha)) + 4} anchor="end" size={14} color={C.volt} tex={`\\alpha = ${deg(params.alpha)}°`} />
            {!tir && (
              <>
                <path d={arcPath(40, beta, false)} fill="none" stroke={C.violet} strokeWidth={2.6} strokeLinecap="round" />
                <MathText x={OX + 58 * Math.sin(outer(beta))} y={OY - 58 * Math.cos(outer(beta)) + 2} size={14} color={C.violet} tex={`\\beta = ${deg(beta / DEG)}°`} />
              </>
            )}
          </g>
        )}

        {tir && showAngles && (
          <Halo x={OX + 62} y={OY - 18} size={13} color={C.spark}>
            луча нет
          </Halo>
        )}
      </g>

      {fib > 0.01 && (
        <g opacity={fib}>
          <rect x={FX0 - 4} y={FTOP - 14} width={FX1 - FX0 + 8} height={FBOT - FTOP + 28} rx={10} fill={C.table} stroke={C.line} strokeWidth={2} />
          <rect x={FX0} y={FTOP} width={FX1 - FX0} height={FBOT - FTOP} fill={C.water} fillOpacity={0.55} stroke={C.volt} strokeWidth={2.2} />
          <MathText x={FX0 + 6} y={FTOP - 22} size={13} color={C.ink2} tex={'n_2 = 1{,}0'} />
          <MathText x={FX1 - 4} y={FBOT + 31} anchor="end" size={13} color={C.volt} tex={`n_1 = ${fmt(n)}`} />
          <Ray segs={segs} color={C.spark} prog={fprog} rect={FIB} width={3.4} />
          {fpath.slice(1, -1).map((b, i) => (
            <line key={i} x1={b[0]} y1={b[1] + (b[1] === FTOP ? -14 : 14)} x2={b[0]} y2={b[1] + (b[1] === FTOP ? 14 : -14)} stroke={C.ink2} strokeWidth={1.4} strokeDasharray="3 3" />
          ))}
          <circle cx={head[0]} cy={head[1]} r={6.2} fill={C.lamp} stroke={C.ink} strokeWidth={1.8} />
          <MathText x={W2} y={269} anchor="middle" size={14} color={C.spark} tex={`\\alpha = ${deg(params.alpha, 0)}° > \\alpha_{пр} = ${deg(acDeg)}°`} />
          <Label x={W2} y={285} size={13} color={C.ink2} anchor="middle" weight={700}>
            на каждой стенке — полное отражение
          </Label>
        </g>
      )}

      <g opacity={board}>
        {showEq && <MathText halo x={12} y={21} size={15} tex={'\\sin(\\alpha_{пр}) = \\frac{n_2}{n_1}'} />}
        {showCrit && (
          <MathText x={348} y={21} anchor="end" size={14} color={C.violet} tex={`\\alpha_{пр} = ${deg(acDeg)}°`} />
        )}
        {showHint && showCrit && (
          <MathText x={W2} y={268} anchor="middle" size={13} color={C.violet} tex={`\\sin(\\alpha_{пр}) = \\frac{${fmt(NAIR)}}{${fmt(n)}} = ${num(NAIR / n, 3)}`} />
        )}
        <Label x={W2} y={285} size={13} color={tir ? C.spark : C.ink2} anchor="middle">
          {status}
        </Label>
      </g>
    </Stage>
  );
}

export const totalReflection: Explainer = {
  id: 'xi-total-reflection',
  grade: 'XI',
  theme: 3,
  title: 'Полное отражение',
  initial: { alpha: 35, n: 1.5, fiber: 0, ...ON },
  glossary: {
    n_1: { name: 'показатель преломления среды, откуда идёт свет' },
    n_2: { name: 'показатель преломления второй среды (воздуха)' },
    α_пр: { name: 'предельный угол — наибольший угол падения, при котором ещё есть преломление', unit: '°' },
  },
  beats: [
    {
      chapter: 'явление',
      caption: 'Свет из стекла в воздух: на границе он частично выходит наружу, частично отражается обратно.',
      params: { alpha: 20, n: 1.5, fiber: 0, crit: 0, eq: 0, hint: 0 },
    },
    {
      chapter: 'явление',
      caption: 'Если увеличить угол падения α, преломлённый луч уходит от нормали и становится слабее.',
      params: { alpha: 35, n: 1.5, fiber: 0, crit: 0, eq: 0, hint: 0 },
    },
    {
      chapter: 'просто',
      caption: 'Есть предельный угол αпр: при нём преломлённый луч «скользит» вдоль границы. Его находят из закона преломления.',
      params: { alpha: 41, n: 1.5, fiber: 0, crit: 1, eq: 1, hint: 0 },
    },
    {
      chapter: 'просто',
      caption: 'Если α больше αпр, синус угла преломления «не помещается» в единицу — наружу луч уже не выйдет.',
      params: { alpha: 55, n: 1.5, fiber: 0, crit: 1, eq: 1, hint: 1 },
    },
    {
      chapter: 'просто',
      caption: 'Вся энергия остаётся в стекле: это полное внутреннее отражение. Так свет бегает по оптоволокну.',
      params: { alpha: 60, n: 1.5, fiber: 1, crit: 1, eq: 1, hint: 1 },
    },
    {
      chapter: 'формула',
      kind: 'formula',
      caption: 'Предельный угол зависит только от показателей преломления двух сред.',
      formula: '\\sin(\\alpha_{пр}) = \\frac{n_2}{n_1}',
      hl: ['α_пр', 'n_1', 'n_2'],
      params: { alpha: 42, n: 1.5, fiber: 0, ...ON },
    },
    {
      chapter: 'формула',
      kind: 'formula',
      caption: 'При угле больше предельного преломлённого луча нет — действует только отражение.',
      formula: 'n_1 \\sin(\\alpha_{пр}) = n_2',
      hl: ['n_1', 'n_2', 'α_пр'],
      params: { alpha: 55, n: 1.5, fiber: 0, ...ON },
    },
    {
      chapter: 'пример',
      kind: 'example',
      caption: 'Стекло $n_1 = 1{,}5$, воздух $n_2 = 1$. Найдём предельный угол.',
      say: 'Стекло n один равно полторы, воздух n два равно один. Найдём предельный угол.',
      given: ['n_1 = 1{,}5', 'n_2 = 1'],
      steps: [
        '\\sin(\\alpha_{пр}) = \\frac{n_2}{n_1} = \\frac{1}{1{,}5} = 0{,}667',
        '\\sin(\\alpha_{пр}) = 0{,}667 \\to \\alpha_{пр} \\approx 41{,}8°',
        '\\alpha = 50° > \\alpha_{пр} — полное отражение',
      ],
      params: { alpha: 50, n: 1.5, fiber: 0, ...ON },
    },
    {
      chapter: 'главное',
      kind: 'summary',
      caption: 'Итог про полное отражение.',
      points: [
        'Возникает при переходе из среды с большим $n$ в среду с меньшим $n$.',
        'Предельный угол: $\\sin(\\alpha_{пр}) = n_2/n_1$.',
        'При $\\alpha \\ge \\alpha_{пр}$ преломлённого луча нет — свет полностью отражается.',
        'Оптоволокно: свет отражается от оболочки и идёт по сердцевине без «утечки».',
      ],
      params: { alpha: 60, n: 1.5, fiber: 1, ...ON },
    },
  ],
  quiz: [
    {
      q: 'В какой ситуации возможно полное внутреннее отражение?',
      options: ['Воздух → стекло', 'Стекло → воздух', 'Стекло → стекло с тем же n'],
      correct: 1,
      why: 'Нужно $n_1 > n_2$: свет из «более плотной» среды пытается выйти в менее плотную.',
    },
    {
      q: '$n_1 = 1{,}33$ (вода), $n_2 = 1$. Чему равен $\\sin(\\alpha_{пр})$?',
      options: ['1,33', '0,75', '0,5'],
      correct: 1,
      why: '$\\sin(\\alpha_{пр}) = n_2/n_1 = 1/1{,}33 \\approx 0{,}75$.',
    },
    {
      q: 'Угол падения 30°, предельный 42°. Что произойдёт на границе стекло—воздух?',
      options: ['Только полное отражение', 'Есть и преломление, и отражение', 'Свет не отражается'],
      correct: 1,
      why: 'Пока $\\alpha < \\alpha_{пр}$, часть света преломляется в воздух, часть отражается.',
    },
  ],
  controls: [
    { key: 'alpha', label: 'Угол падения α', min: 0, max: 85, step: 0.5, unit: '°', digits: 1 },
    { key: 'n', label: 'Показатель преломления n₁', min: 1.2, max: 2.4, step: 0.05, digits: 2 },
    { key: 'fiber', label: 'Оптоволокно: 0 — нет, 1 — да', min: 0, max: 1, step: 1, digits: 0 },
  ],
  Scene,
};