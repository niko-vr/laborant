import type { PointerEvent } from 'react';
import { C, fadeIn, Label, num, Stage } from '../../kit';
import { MathText } from '../../math';
import type { Explainer, SceneProps } from '../../types';
import { Eye, Halo, n1, Ray, svgPoint, VArrow, ease, type Pt, type Rect, type Seg } from './common';
import { describeImage, HC, lensGeom, regionLabel } from './lensGeom';

const W = 360;
const LX = 150;
const AY = 145;
const SC = 11;
const LR = 92;
const OPT: Rect = { x0: 0, y0: 46, x1: W, y1: 244 };
const D_MIN = 1.5;
const D_MAX = 12;
const XR = (W - LX) / SC;

const X = (c: number) => LX + c * SC;
const Y = (c: number) => AY - c * SC;
const P = (x: number, y: number): Pt => [X(x), Y(y)];

const RAY1 = C.spark;
const RAY2 = C.volt;
const RAY3 = C.ok;

const ON = { ray1: 1, ray2: 1, ray3: 1, image: 1, formula: 1, eye: 1 };

function LensShape({ converging }: { converging: boolean }) {
  const top = AY - LR;
  const bot = AY + LR;
  const d = converging
    ? `M${LX} ${top} Q${LX + 20} ${AY} ${LX} ${bot} Q${LX - 20} ${AY} ${LX} ${top} Z`
    : `M${LX - 9} ${top} L${LX + 9} ${top} Q${LX - 3} ${AY} ${LX + 9} ${bot} L${LX - 9} ${bot} Q${LX + 3} ${AY} ${LX - 9} ${top} Z`;
  const tip = (y: number, up: boolean) => {
    const s = up ? -1 : 1;
    const apex = converging ? y + s * 7 : y - s * 1;
    const base = converging ? y - s * 2 : y + s * 8;
    return `M${LX} ${apex} L${LX - 6.5} ${base} L${LX + 6.5} ${base} Z`;
  };
  return (
    <g>
      <path d={d} fill={C.water} fillOpacity={0.55} stroke={C.volt} strokeWidth={2.6} strokeLinejoin="round" />
      <path d={tip(top, true)} fill={C.volt} />
      <path d={tip(bot, false)} fill={C.volt} />
    </g>
  );
}

function Scene({ params, t, beat, setParam }: SceneProps) {
  const free = beat === null;
  const Fa = params.F;
  const kind = params.kind >= 0 ? 1 : -1;
  const Fs = kind * Fa;
  const converging = kind > 0;
  const d = params.d;

  const g = lensGeom(d, Fs);
  const h = HC;

  const prog1 = free || params.ray1 > 0 ? (free ? 1 : ease(Math.min(1, t / 2.4))) : 0;
  const prog2 = free || params.ray2 > 0 ? (free ? 1 : params.ray1 > 0 ? ease(Math.min(1, t / 2.2)) : 0) : 0;
  const prog3 = free || params.ray3 > 0 ? (free ? 1 : params.ray2 > 0 ? ease(Math.min(1, t / 2.4)) : 0) : 0;
  const showImage = free || params.image > 0;
  const imgAlpha = free || params.image > 0 ? (free ? 1 : fadeIn(t, 0.2, 0.6)) : 0;
  const showFormula = showImage && (free || params.formula > 0);
  const virtual = !g.parallel && !g.real;
  const showEye = virtual && (free || params.eye > 0);

  const imgOn = !g.parallel;
  const imgX = imgOn ? g.f : 0;
  const imgTip = imgOn ? P(imgX, g.hi) : [0, 0];

  const seg = (a: Pt, b: Pt, o: Partial<Seg> = {}): Seg => ({ a, b, ...o });
  const endAt = (fn: (x: number) => number): Pt => P(XR, fn(XR));

  const r1: Seg[] = [seg(P(-d, h), P(0, h))];
  const r1y = (x: number) => h - (h / Fs) * x;
  if (g.real && g.f < XR) {
    r1.push(seg(P(0, h), P(g.f, g.hi)), seg(P(g.f, g.hi), endAt(r1y), { faint: true }));
  } else {
    r1.push(seg(P(0, h), endAt(r1y)));
  }
  if (virtual) r1.push(seg(P(0, h), P(g.f, g.hi), { dashed: true }));

  const r2y = (x: number) => -(h / d) * x;
  const r2: Seg[] = [seg(P(-d, h), P(0, 0))];
  if (g.real && g.f < XR) {
    r2.push(seg(P(0, 0), P(g.f, g.hi)), seg(P(g.f, g.hi), endAt(r2y), { faint: true }));
  } else {
    r2.push(seg(P(0, 0), endAt(r2y)));
  }
  if (virtual && Math.abs(g.f) > d) r2.push(seg(P(-d, h), P(g.f, g.hi), { dashed: true }));

  const r3ok = !g.parallel && Math.abs(g.y3) <= LR / SC - 0.3;
  const r3: Seg[] = [];
  if (r3ok) {
    r3.push(seg(P(-d, h), P(0, g.y3)));
    if (g.real && g.f < XR) {
      r3.push(seg(P(0, g.y3), P(g.f, g.hi)), seg(P(g.f, g.hi), P(XR, g.y3), { faint: true }));
    } else {
      r3.push(seg(P(0, g.y3), P(XR, g.y3)));
    }
    if (converging && d < Fs) r3.push(seg(P(-d, h), P(-Fs, 0), { dashed: true }));
    if (!converging) r3.push(seg(P(0, g.y3), P(-Fs, 0), { dashed: true }));
    if (virtual) r3.push(seg(P(0, g.y3), P(g.f, g.hi), { dashed: true }));
  }

  const handleDrag = (e: PointerEvent<SVGElement>) => {
    if (!free || (e.type === 'pointermove' && e.buttons === 0)) return;
    const [px] = svgPoint(e);
    setParam('d', Math.round(Math.max(D_MIN, Math.min(D_MAX, (LX - px) / SC)) * 20) / 20);
  };

  const ticks = [
    { x: -2 * Fa, lab: '2F' },
    { x: -Fa, lab: 'F' },
    { x: Fa, lab: 'F' },
    { x: 2 * Fa, lab: '2F' },
  ];

  const typeInfo = describeImage(d, Fs);
  const cond = regionLabel(d, Fs);
  const fStr = g.parallel ? '∞' : n1(g.f);
  const exact = g.parallel || Math.abs(Math.round(g.f * 10) / 10 - g.f) < 0.005;
  const wrap = (v: number) => (v < 0 ? `(${n1(v)})` : n1(v));
  const objX = X(-d);
  const imgColor = C.violet;

  return (
    <Stage label="Построение изображения в тонкой линзе">
      <defs>
        <clipPath id="lens-clip">
          <rect x={OPT.x0} y={OPT.y0} width={OPT.x1 - OPT.x0} height={OPT.y1 - OPT.y0} />
        </clipPath>
      </defs>

      <line x1={6} y1={AY} x2={W - 6} y2={AY} stroke={C.ink2} strokeWidth={1.8} strokeLinecap="round" />
      {ticks.map((k) => (
        <g key={k.x}>
          <line x1={X(k.x)} y1={AY - 5} x2={X(k.x)} y2={AY + 5} stroke={C.ink} strokeWidth={2.2} strokeLinecap="round" />
          {k.lab === 'F' && <circle cx={X(k.x)} cy={AY} r={4.2} fill={C.lamp} stroke={C.ink} strokeWidth={1.6} />}
          <Halo x={X(k.x)} y={AY + 21} anchor="middle" size={13} color={k.lab === 'F' ? C.ink : C.ink2}>
            {k.lab}
          </Halo>
        </g>
      ))}
      {!showEye && (
        <Halo x={W - 8} y={AY - 8} anchor="end" size={11} weight={700} color={C.ink2}>
          оптическая ось
        </Halo>
      )}

      <LensShape converging={converging} />

      {(free || params.ray1 > 0) && <Ray segs={r1} color={RAY1} prog={prog1} rect={OPT} />}
      {(free || params.ray2 > 0) && <Ray segs={r2} color={RAY2} prog={prog2} rect={OPT} />}
      {(free || params.ray3 > 0) && r3ok && <Ray segs={r3} color={RAY3} prog={prog3} rect={OPT} />}

      <g clipPath="url(#lens-clip)">
        <VArrow x1={objX} y1={AY} x2={objX} y2={Y(h)} color={C.ink} width={4} head={11} />
        {showImage && imgOn && (
          <VArrow x1={X(imgX)} y1={AY} x2={X(imgX)} y2={Y(g.hi)} color={imgColor} width={4} dashed={virtual} opacity={imgAlpha * (virtual ? 0.85 : 1)} head={11} />
        )}
      </g>
      <Halo x={objX} y={Y(h) - 7} anchor="middle" size={14}>
        A
      </Halo>
      {showImage && imgOn && imgTip[1] > OPT.y0 + 8 && imgTip[1] < OPT.y1 - 6 && imgTip[0] > 8 && imgTip[0] < W - 8 && (
        <Halo x={imgTip[0]} y={g.hi >= 0 ? imgTip[1] - 8 : Math.max(imgTip[1] + 17, AY + 38)} anchor="middle" size={14} color={imgColor} opacity={imgAlpha}>
          A′
        </Halo>
      )}

      {showEye && <Eye x={338} y={AY} opacity={free ? 1 : fadeIn(t, 0.2, 0.6)} />}

      {free && (
        <>
          <circle cx={objX} cy={AY} r={7} fill={C.lamp} stroke={C.ink} strokeWidth={2} />
          {t < 7 && (
            <Halo x={LX - 22} y={OPT.y0 + 14} anchor="end" size={12} weight={700} color={C.ink2} opacity={1 - ease((t - 5) / 2)}>
              тяни предмет ↔
            </Halo>
          )}
          <rect
            x={0}
            y={OPT.y0}
            width={LX - 16}
            height={OPT.y1 - OPT.y0}
            fill="transparent"
            style={{ touchAction: 'none', cursor: 'ew-resize' }}
            onPointerDown={(e) => {
              e.currentTarget.setPointerCapture(e.pointerId);
              handleDrag(e);
            }}
            onPointerMove={handleDrag}
          />
          <rect
            x={LX - 15}
            y={AY - LR}
            width={30}
            height={2 * LR}
            fill="transparent"
            style={{ cursor: 'pointer' }}
            onClick={() => setParam('kind', -kind)}
          />
        </>
      )}

      {showFormula && (
        <g opacity={free ? 1 : fadeIn(t, 0.2, 0.6)}>
          <MathText halo x={12} y={21} size={15} tex={'\\frac{1}{F} = \\frac{1}{d} + \\frac{1}{f}'} />
          <Label x={W - 12} y={21} size={15} color={C.violet} anchor="end">
            {cond}
          </Label>
          <MathText x={12} y={38} size={12.5} color={C.ink2} tex={g.parallel ? 'f \\to \\infty' : `\\frac{1}{${wrap(Fs)}} ${exact ? '=' : '\\approx'} \\frac{1}{${n1(d)}} + \\frac{1}{${wrap(g.f)}}`} />
        </g>
      )}

      {showImage && imgOn && (
        <g opacity={imgAlpha}>
          <g>
            <line x1={objX} y1={AY + 26} x2={objX} y2={253} stroke={C.muted} strokeDasharray="2 4" />
            <line x1={objX} y1={253} x2={LX} y2={253} stroke={C.ink2} strokeWidth={1.8} strokeLinecap="round" />
            <line x1={objX} y1={248} x2={objX} y2={258} stroke={C.ink2} strokeWidth={1.8} strokeLinecap="round" />
            <line x1={LX} y1={248} x2={LX} y2={258} stroke={C.ink2} strokeWidth={1.8} strokeLinecap="round" />
            <MathText x={(objX + LX) / 2} y={250} anchor="middle" size={12} color={C.ink2} tex="d" />
          </g>
          {X(imgX) > 4 && X(imgX) < W - 4 && (
            <g>
              <line x1={X(imgX)} y1={AY + 26} x2={X(imgX)} y2={virtual ? 264 : 253} stroke={C.muted} strokeDasharray="2 4" />
              <line x1={X(imgX)} y1={virtual ? 264 : 253} x2={LX} y2={virtual ? 264 : 253} stroke={imgColor} strokeWidth={1.8} strokeLinecap="round" />
              <line x1={X(imgX)} y1={(virtual ? 264 : 253) - 5} x2={X(imgX)} y2={(virtual ? 264 : 253) + 5} stroke={imgColor} strokeWidth={1.8} strokeLinecap="round" />
              <line x1={LX} y1={(virtual ? 264 : 253) - 5} x2={LX} y2={(virtual ? 264 : 253) + 5} stroke={imgColor} strokeWidth={1.8} strokeLinecap="round" />
              <MathText x={(X(imgX) + LX) / 2} y={(virtual ? 264 : 253) - 3} anchor="middle" size={12} color={imgColor} tex={virtual ? '|f|' : 'f'} />
            </g>
          )}
        </g>
      )}

      {showImage && (
        <g opacity={imgAlpha}>
          <Label x={W / 2} y={283} size={14} color={C.violet} anchor="middle">
            {typeInfo.text}
          </Label>
          <Label x={W / 2} y={297} size={12.5} color={C.ink2} anchor="middle" weight={700}>
            {`d = ${n1(d)} см · f = ${fStr}${g.parallel ? '' : ' см'} · Γ = ${g.parallel ? '∞' : num(g.gamma, 2)}`}
          </Label>
        </g>
      )}
    </Stage>
  );
}

export const thinLens: Explainer = {
  id: 'xi-thin-lens',
  grade: 'XI',
  theme: 3,
  title: 'Формула тонкой линзы',
  initial: { d: 9, F: 4, kind: 1, ...ON },
  glossary: {
    F: { name: 'фокусное расстояние линзы', unit: 'м' },
    d: { name: 'расстояние от предмета до линзы', unit: 'м' },
    f: { name: 'расстояние от линзы до изображения', unit: 'м' },
    Γ: { name: 'линейное увеличение |Γ| = |f/d|', unit: 'безразм.' },
    H: { name: 'высота изображения', unit: 'м' },
    h: { name: 'высота предмета', unit: 'м' },
  },
  beats: [
    {
      chapter: 'явление',
      caption: 'Собирающая линза преломляет свет так, что параллельный оси луч после линзы проходит через фокус F.',
      params: { d: 9, F: 4, kind: 1, ray1: 1, ray2: 0, ray3: 0, image: 0, formula: 0, eye: 0 },
    },
    {
      chapter: 'явление',
      caption: 'Предмет A стоит слева. По трём особым лучам можно найти, где на оси появится изображение.',
      params: { d: 9, F: 4, kind: 1, ray1: 1, ray2: 1, ray3: 1, image: 0, formula: 0, eye: 0 },
    },
    {
      chapter: 'просто',
      caption: 'Луч через центр линзы почти не отклоняется — идёт как прямая. Второй «кирпичик» построения.',
      params: { d: 9, F: 4, kind: 1, ray1: 0, ray2: 1, ray3: 0, image: 0, formula: 0, eye: 0 },
    },
    {
      chapter: 'просто',
      caption: 'Луч, прошедший через F до линзы, выходит параллельно оси. Пересечение лучей даёт вершину A′.',
      params: { d: 9, F: 4, kind: 1, ray1: 1, ray2: 1, ray3: 1, image: 1, formula: 0, eye: 0 },
    },
    {
      chapter: 'просто',
      caption: 'Дальше 2F изображение уменьшенное и перевёрнутое. Между F и 2F — больше предмета, тоже перевёрнутое.',
      params: { d: 6, F: 4, kind: 1, ray1: 1, ray2: 1, ray3: 1, image: 1, formula: 1, eye: 0 },
    },
    {
      chapter: 'просто',
      caption: 'Ближе F лучи после линзы расходятся — на экране ничего, зато глаз видит мнимое прямое A′ слева от линзы.',
      params: { d: 2.5, F: 4, kind: 1, ray1: 1, ray2: 1, ray3: 1, image: 1, formula: 1, eye: 1 },
    },
    {
      chapter: 'формула',
      kind: 'formula',
      caption: 'Связь между расстоянием до предмета, до изображения и фокусным расстоянием.',
      formula: '\\frac{1}{F} = \\frac{1}{d} + \\frac{1}{f}',
      hl: ['F', 'd', 'f'],
      params: { d: 6, F: 4, kind: 1, ...ON },
    },
    {
      chapter: 'формула',
      kind: 'formula',
      caption: 'Во сколько раз изображение больше или меньше предмета по высоте.',
      formula: 'Γ = \\frac{H}{h} = |\\frac{f}{d}|',
      hl: ['Γ', 'H', 'h', 'f', 'd'],
      params: { d: 6, F: 4, kind: 1, ...ON },
    },
    {
      chapter: 'пример',
      kind: 'example',
      caption: 'Собирающая линза: $F = 20$ см, предмет на расстоянии $d = 30$ см. Найдём $f$ и увеличение.',
      say: 'Собирающая линза: F двадцать сантиметров, предмет в тридцати сантиметрах. Найдём f и увеличение.',
      given: ['F = 20\\ см', 'd = 30\\ см'],
      steps: [
        '\\frac{1}{f} = \\frac{1}{F} - \\frac{1}{d} = \\frac{1}{20} - \\frac{1}{30} = \\frac{1}{60}',
        'f = 60\\ см — изображение за линзой, действительное',
        'Γ = |\\frac{f}{d}| = \\frac{60}{30} = 2',
      ],
      params: { d: 6, F: 4, kind: 1, ...ON },
    },
    {
      chapter: 'главное',
      kind: 'summary',
      caption: 'Главное о тонкой линзе.',
      points: [
        'Три луча: параллельный → через F; через центр — без излома; через F → параллельно оси.',
        'Формула тонкой линзы: $\\frac{1}{F} = \\frac{1}{d} + \\frac{1}{f}$.',
        'Дальше $2F$ — уменьшенное действительное; между F и $2F$ — увеличенное; ближе F — мнимое прямое.',
        'Увеличение $Γ = |f/d|$; рассеивающая линза даёт только мнимое уменьшенное изображение.',
      ],
      params: { d: 6, F: 4, kind: -1, ...ON },
    },
  ],
  quiz: [
    {
      q: 'Предмет в два раза дальше от собирающей линзы, чем фокус (d = 2F). Где изображение?',
      options: ['Тоже в F', 'В 2F за линзой', 'Мнимое слева'],
      correct: 1,
      why: 'При $d = 2F$ из формулы $1/f = 1/F - 1/(2F)$ получаем $f = 2F$ — уменьшенное действительное.',
    },
    {
      q: 'Знак фокусного F для рассеивающей линзы в формуле…',
      options: ['Отрицательный', 'Положительный', 'Ноль'],
      correct: 0,
      why: 'Рассеивающая линза имеет отрицательное фокусное; подставляют $F < 0$, изображение мнимое.',
    },
    {
      q: '$F = 10$ см, $d = 15$ см. Чему равно $f$?',
      options: ['30 см', '6 см', '−30 см'],
      correct: 0,
      why: '$1/f = 1/10 - 1/15 = 1/30$, значит $f = 30$ см.',
    },
  ],
  controls: [
    { key: 'd', label: 'Расстояние до предмета d', min: D_MIN, max: D_MAX, step: 0.5, unit: 'см', digits: 1 },
    { key: 'F', label: 'Фокусное расстояние |F|', min: 2, max: 5, step: 0.5, unit: 'см', digits: 1 },
    { key: 'kind', label: 'Линза', min: -1, max: 1, step: 2, options: ['рассеивающая', 'собирающая'] },
  ],
  Scene,
};