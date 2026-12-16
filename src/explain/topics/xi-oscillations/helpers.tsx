import { fadeIn } from '../../kit';

/** Прозрачность элемента, появляющегося на шаге `from`: 0 до него, плавно на нём, 1 после и в режиме «Сам». */
export function reveal(beat: number | null, t: number) {
  return (from: number) => (beat === null || beat > from ? 1 : beat === from ? fadeIn(t) : 0);
}

/** Флаг из params: 0 — скрыто, в «Сам» сразу 1, в шаге урока плавно проявляется. */
export function flagOn(flag: number | undefined, free: boolean, t: number) {
  if (flag === undefined || flag <= 0) return 0;
  return free ? 1 : fadeIn(t);
}

/** Пружина-зигзаг между двумя точками: прямые выводы по краям и `turns` зубцов амплитуды `amp`. */
export function springPath(x1: number, y1: number, x2: number, y2: number, turns: number, amp: number) {
  const len = Math.hypot(x2 - x1, y2 - y1);
  if (len < 1) return `M${x1} ${y1}`;
  const ux = (x2 - x1) / len;
  const uy = (y2 - y1) / len;
  const nx = -uy;
  const ny = ux;
  const lead = Math.min(10, len * 0.15);
  const a0 = lead;
  const a1 = len - lead;
  const parts = [`M${x1} ${y1}`];
  const n = turns * 2;
  for (let i = 0; i < n; i += 1) {
    const s = a0 + ((i + 0.5) / n) * (a1 - a0);
    const side = i % 2 === 0 ? 1 : -1;
    parts.push(`L${x1 + ux * s + nx * amp * side} ${y1 + uy * s + ny * amp * side}`);
  }
  parts.push(`L${x1 + ux * a1} ${y1 + uy * a1}`, `L${x2} ${y2}`);
  return parts.join(' ');
}

/**
 * Бегущий график: точки (время от левого края окна, значение).
 * Пока t меньше окна, кривая рисуется с нуля; потом окно едет вместе с t.
 * С `prefill` кривая заполнена и до начала шага (непрерывное продолжение функции).
 */
export function trace(fn: (s: number) => number, t: number, win: number, prefill = false, n = 140): [number, number][] {
  const t0 = prefill ? t - win : Math.max(0, t - win);
  const pts: [number, number][] = [];
  for (let k = 0; k <= n; k += 1) {
    const s = t0 + ((t - t0) * k) / n;
    pts.push([s - t0, fn(s)]);
  }
  return pts;
}

/** Координаты указателя в системе SVG. */
export function svgPoint(e: { clientX: number; clientY: number; currentTarget: Element }) {
  const svg = (e.currentTarget as SVGElement).ownerSVGElement ?? (e.currentTarget as SVGSVGElement);
  const m = svg.getScreenCTM();
  if (!m) return { x: 0, y: 0 };
  const p = new DOMPoint(e.clientX, e.clientY).matrixTransform(m.inverse());
  return { x: p.x, y: p.y };
}
