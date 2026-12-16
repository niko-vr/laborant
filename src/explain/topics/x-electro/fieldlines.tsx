import { Arrow, C, fadeIn, Stage } from '../../kit';
import { MathText } from '../../math';
import type { Explainer, SceneProps } from '../../types';
import { Charge, clamp, Txt } from './common';

type Pt = { x: number; y: number; q: number; r: number };
type Line = { pts: [number, number][]; flip: boolean };

const CY = 150;
const STEP = 3;
const MAX_STEPS = 420;
const GROW = 1.6;

const radiusOf = (q: number) => 10 + 2 * Math.abs(q);

function fieldAt(charges: Pt[], x: number, y: number) {
  let ex = 0;
  let ey = 0;
  for (const c of charges) {
    const dx = x - c.x;
    const dy = y - c.y;
    const d2 = dx * dx + dy * dy;
    const d3 = d2 * Math.sqrt(d2);
    ex += (c.q * dx) / d3;
    ey += (c.q * dy) / d3;
  }
  return [ex, ey] as const;
}

function trace(charges: Pt[], from: Pt, angle: number, sgn: 1 | -1): [number, number][] {
  let x = from.x + (from.r + 2) * Math.cos(angle);
  let y = from.y + (from.r + 2) * Math.sin(angle);
  const pts: [number, number][] = [[x, y]];
  for (let i = 0; i < MAX_STEPS; i += 1) {
    const [ex, ey] = fieldAt(charges, x, y);
    const m = Math.hypot(ex, ey);
    if (m < 1e-12) break;
    x += (sgn * STEP * ex) / m;
    y += (sgn * STEP * ey) / m;
    if (x < 3 || x > 357 || y < 3 || y > 297) {
      pts.push([x, y]);
      break;
    }
    if (charges.some((c) => c !== from && Math.hypot(x - c.x, y - c.y) < c.r + 1)) {
      pts.push([x, y]);
      break;
    }
    if (i % 2 === 1) pts.push([x, y]);
  }
  return pts;
}

function buildLines(charges: Pt[]): Line[] {
  const lines: Line[] = [];
  const hasPositive = charges.some((c) => c.q > 0);
  for (const c of charges) {
    if (c.q > 0 || (!hasPositive && c.q < 0)) {
      const n = 6 * Math.abs(c.q);
      for (let k = 0; k < n; k += 1) {
        const a = (2 * Math.PI * k) / n;
        const flip = c.q < 0;
        lines.push({ pts: trace(charges, c, a, flip ? -1 : 1), flip });
      }
    }
  }
  return lines;
}

function Scene({ params, t, beat }: SceneProps) {
  const free = beat === null;
  const { q1, q2, lines: linesFlag, probe: probeFlag } = params;
  const both = q1 !== 0 && q2 !== 0;
  const charges: Pt[] = [];
  if (q1 !== 0) charges.push({ x: both ? 115 : 180, y: CY, q: q1, r: radiusOf(q1) });
  if (q2 !== 0) charges.push({ x: both ? 245 : 180, y: CY, q: q2, r: radiusOf(q2) });

  const lines = buildLines(charges);
  const showLines = free || linesFlag > 0;
  const grow = showLines ? (free ? 1 : clamp(t / GROW, 0, 1)) : 0;

  let probe: { x: number; y: number; ex: number; ey: number } | null = null;
  if (lines.length && showLines) {
    const target = -1.15;
    let best = -1;
    let bestScore = Infinity;
    lines.forEach((l, i) => {
      const [sx, sy] = l.pts[0];
      const first = charges.find((c) => Math.hypot(sx - c.x, sy - c.y) < c.r + 4);
      if (!first || l.pts.length < 24) return;
      const a = Math.atan2(sy - first.y, sx - first.x);
      const score = Math.abs(Math.atan2(Math.sin(a - target), Math.cos(a - target))) + (first === charges[0] ? 0 : 0.05);
      if (score < bestScore) {
        bestScore = score;
        best = i;
      }
    });
    if (best >= 0) {
      const l = lines[best];
      const [px, py] = l.pts[Math.min(16, Math.floor(l.pts.length * 0.55))];
      const [ex, ey] = fieldAt(charges, px, py);
      const m = Math.hypot(ex, ey);
      probe = { x: px, y: py, ex: ex / m, ey: ey / m };
    }
  }
  const probeA = (free || probeFlag > 0) && probe ? (free ? 1 : fadeIn(t, 0, 0.5)) : 0;

  return (
    <Stage label="Линии напряжённости электростатического поля">
      <Txt x={14} y={26} size={15}>
        линии напряжённости
      </Txt>

      {showLines && (
        <g fill="none" stroke={C.ink2} strokeWidth={2} strokeLinecap="round" strokeLinejoin="round">
          {lines.map((l, i) => {
            const n = Math.max(2, Math.floor(l.pts.length * grow));
            const shown = l.pts.slice(0, n);
            return <polyline key={i} points={shown.map(([x, y]) => `${x.toFixed(1)},${y.toFixed(1)}`).join(' ')} />;
          })}
        </g>
      )}
      {showLines &&
        lines.map((l, i) => {
          const idx = Math.floor(l.pts.length * 0.42);
          if (idx < 2 || idx + 1 >= l.pts.length || idx >= l.pts.length * grow) return null;
          const [ax, ay] = l.pts[idx];
          const [bx, by] = l.pts[idx + 1];
          let ux = bx - ax;
          let uy = by - ay;
          const m = Math.hypot(ux, uy);
          if (m < 1e-6) return null;
          ux = (l.flip ? -ux : ux) / m;
          uy = (l.flip ? -uy : uy) / m;
          const s = 6;
          return (
            <path
              key={`h${i}`}
              d={`M${ax + ux * s} ${ay + uy * s} L${ax - ux * s - uy * s * 0.8} ${ay - uy * s + ux * s * 0.8} L${ax - ux * s + uy * s * 0.8} ${ay - uy * s - ux * s * 0.8} Z`}
              fill={C.ink2}
            />
          );
        })}

      {charges.map((c, i) => (
        <Charge key={i} x={c.x} y={c.y} sign={c.q > 0 ? 1 : -1} r={c.r} />
      ))}

      {probe && probeA > 0 && (
        <g opacity={probeA}>
          <circle cx={probe.x} cy={probe.y} r={6} fill={C.lamp} stroke={C.ink} strokeWidth={2} />
          <Arrow x1={probe.x} y1={probe.y} x2={probe.x + probe.ex * 44} y2={probe.y + probe.ey * 44} color={C.volt} width={3.5} />
          <MathText
            x={probe.x + probe.ex * 44 + (probe.ex >= 0 ? 6 : -6)}
            y={probe.y + probe.ey * 44 + (probe.ey >= 0 ? 16 : -6)}
            color={C.volt}
            anchor={probe.ex >= 0 ? 'start' : 'end'}
            tex="E"
          />
        </g>
      )}

      {free && (
        <Txt x={14} y={288} size={13} color={C.ink2}>
          Линии идут от «+» к «−»
        </Txt>
      )}
    </Stage>
  );
}

const ON = { lines: 1, probe: 1 };

export const fieldLines: Explainer = {
  id: 'x-field-lines',
  grade: 'X',
  theme: 3,
  title: 'Линии напряженности электростатического поля',
  initial: { q1: 2, q2: 0, ...ON },
  glossary: {
    q_1: { name: 'левый точечный заряд', unit: 'Кл' },
    q_2: { name: 'правый точечный заряд', unit: 'Кл' },
  },
  beats: [
    {
      chapter: 'явление',
      caption: 'Вокруг заряженного тела всюду есть электрическое поле. Его удобно рисовать линиями напряжённости.',
      params: { q1: 2, q2: 0, lines: 0, probe: 0 },
    },
    {
      chapter: 'явление',
      caption: 'У положительного заряда линии выходят наружу — поле «расходится» от источника.',
      params: { q1: 2, q2: 0, lines: 1, probe: 0 },
    },
    {
      chapter: 'просто',
      caption: 'У отрицательного заряда линии подходят к телу — поле направлено к заряду.',
      params: { q1: -2, q2: 0, lines: 1, probe: 0 },
    },
    {
      chapter: 'просто',
      caption: 'Между «+» и «−» линии идут от плюса к минусу — как тропинки от источника к стоку.',
      params: { q1: 2, q2: -2, lines: 1, probe: 0 },
    },
    {
      chapter: 'просто',
      caption: 'Два одинаковых «+» — линии не сходятся; чем больше |q|, тем больше линий начинается у заряда.',
      params: { q1: 2, q2: 2, lines: 1, probe: 0 },
    },
    {
      chapter: 'формула',
      kind: 'formula',
      caption: 'В любой точке вектор напряжённости E касателен к линии и показывает её направление.',
      formula: '\\vec{E} \\parallel \\text{линии напряжённости}',
      hl: ['E'],
      params: { q1: 2, q2: -2, ...ON },
    },
    {
      chapter: 'формула',
      kind: 'formula',
      caption: 'Модуль поля точечного заряда падает с расстоянием — поэтому линии реже вдали.',
      formula: 'E = k\\dfrac{|q|}{r^2}',
      hl: ['E', 'k', 'q', 'r'],
      params: { q1: 3, q2: -1, ...ON },
    },
    {
      chapter: 'пример',
      kind: 'example',
      caption: 'Два заряда +2 нКл и −2 нКл. Опишем рисунок поля.',
      given: ['q_1 = +2\\ \\text{нКл}', 'q_2 = -2\\ \\text{нКл}'],
      steps: [
        'От q₁ линии идут наружу, к q₂ — сходятся',
        'Между зарядами линии почти прямые и плотнее — там поле сильнее',
        'Вектор \\vec{E} в каждой точке направлен по касательной к линии от «+» к «−»',
      ],
      params: { q1: 2, q2: -2, ...ON },
    },
    {
      chapter: 'главное',
      kind: 'summary',
      caption: 'Линии поля — главное.',
      points: [
        'Линия напряжённости в каждой точке касательна к вектору $\\vec{E}$.',
        'Линии выходят из положительных зарядов и входят в отрицательные.',
        'Одноимённые заряды «разталкивают» линии, разноимённые — соединяют.',
        'Плотность линий грубо показывает, где поле сильнее.',
      ],
      params: { q1: 3, q2: -1, ...ON },
    },
  ],
  quiz: [
    {
      q: 'Куда направлены линии напряжённости у одинокого отрицательного заряда?',
      options: ['От заряда во все стороны', 'К заряду со всех сторон', 'По окружностям вокруг'],
      correct: 1,
      why: 'Линии показывают направление $\\vec{E}$: у «−» вектор поля в любой точке направлен к заряду.',
    },
    {
      q: 'Между плюсом и минусом линии…',
      options: ['Не пересекаются', 'Идут от «+» к «−»', 'Замкнуты сами на себя'],
      correct: 1,
      why: 'В электростатике линии соединяют положительные и отрицательные заряды или уходят в бесконечность.',
    },
    {
      q: 'Увеличили модуль положительного заряда. Что с числом линий от него?',
      options: ['Меньше', 'Больше', 'Не изменится'],
      correct: 1,
      why: 'Число линий, выходящих из заряда, пропорционально $|q|$ — так удобно изображать силу поля.',
    },
  ],
  controls: [
    { key: 'q1', label: 'Левый заряд $q_1$', min: -3, max: 3, step: 1, unit: 'нКл', digits: 0 },
    { key: 'q2', label: 'Правый заряд $q_2$', min: -3, max: 3, step: 1, unit: 'нКл', digits: 0 },
  ],
  Scene,
};