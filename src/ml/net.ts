import { SITUATIONS, type Situation } from './round';

export type Layer = { w: number[][]; b: number[] };

export type Bundle = {
  mean: number[];
  std: number[];
  hidden: Layer;
  out: Layer;
  /** Если верхняя вероятность не обгоняет вторую на столько, ответ — ничья. */
  gap: number;
};

export type Example = { x: number[]; target: number[] };

const OUT = SITUATIONS.length;

export function softmax(z: number[]): number[] {
  const m = Math.max(...z);
  const e = z.map((v) => Math.exp(v - m));
  const s = e.reduce((a, b) => a + b, 0);
  return e.map((v) => v / s);
}

export function forward(bundle: Pick<Bundle, 'hidden' | 'out'>, x: number[]): { h: number[]; p: number[] } {
  const z1 = bundle.hidden.b.map((b, i) => b + dot(bundle.hidden.w[i], x));
  const h = z1.map((v) => (v > 0 ? v : 0));
  const z2 = bundle.out.b.map((b, i) => b + dot(bundle.out.w[i], h));
  return { h, p: softmax(z2) };
}

function dot(w: number[], x: number[]): number {
  let s = 0;
  for (let i = 0; i < w.length; i += 1) s += w[i] * x[i];
  return s;
}

export function applyNorm(bundle: Pick<Bundle, 'mean' | 'std'>, x: number[]): number[] {
  return x.map((v, i) => (v - bundle.mean[i]) / (bundle.std[i] || 1));
}

function zeros(n: number, m: number): number[][] {
  return Array.from({ length: n }, () => new Array<number>(m).fill(0));
}

function cloneLayer(l: Layer): Layer {
  return { w: l.w.map((row) => row.slice()), b: l.b.slice() };
}

/** Прямой и обратный проход. Целевая метка может быть мягкой: сумма долей равна 1. */
export function trainNet(data: Example[], hidden: number, epochs: number, lr: number, seed = 1): { hidden: Layer; out: Layer } {
  let state = seed;
  const rnd = () => {
    state = (state * 1664525 + 1013904223) >>> 0;
    return state / 4294967296;
  };
  const fan = (n: number, m: number) => {
    const s = Math.sqrt(2 / m);
    return Array.from({ length: n }, () => Array.from({ length: m }, () => (rnd() * 2 - 1) * s));
  };
  const net = {
    hidden: { w: fan(hidden, data[0].x.length), b: new Array<number>(hidden).fill(0) },
    out: { w: fan(OUT, hidden), b: new Array<number>(OUT).fill(0) },
  };
  const vh = cloneLayer(net.hidden);
  const vo = cloneLayer(net.out);
  vh.w.forEach((row) => row.fill(0));
  vh.b.fill(0);
  vo.w.forEach((row) => row.fill(0));
  vo.b.fill(0);
  const mom = 0.9;

  for (let epoch = 0; epoch < epochs; epoch += 1) {
    for (let i = data.length - 1; i > 0; i -= 1) {
      const j = Math.floor(rnd() * (i + 1));
      [data[i], data[j]] = [data[j], data[i]];
    }
    for (const ex of data) {
      const z1 = net.hidden.b.map((b, k) => b + dot(net.hidden.w[k], ex.x));
      const h = z1.map((v) => (v > 0 ? v : 0));
      const p = softmax(net.out.b.map((b, k) => b + dot(net.out.w[k], h)));
      const dz = p.map((v, k) => v - ex.target[k]);
      const dh = new Array<number>(hidden).fill(0);
      for (let o = 0; o < OUT; o += 1) {
        for (let k = 0; k < hidden; k += 1) dh[k] += dz[o] * net.out.w[o][k];
      }
      for (let o = 0; o < OUT; o += 1) {
        for (let k = 0; k < hidden; k += 1) {
          const g = dz[o] * h[k];
          vo.w[o][k] = mom * vo.w[o][k] + g;
          net.out.w[o][k] -= lr * vo.w[o][k];
        }
        vo.b[o] = mom * vo.b[o] + dz[o];
        net.out.b[o] -= lr * vo.b[o];
      }
      for (let k = 0; k < hidden; k += 1) {
        if (z1[k] <= 0) continue;
        for (let j = 0; j < ex.x.length; j += 1) {
          const g = dh[k] * ex.x[j];
          vh.w[k][j] = mom * vh.w[k][j] + g;
          net.hidden.w[k][j] -= lr * vh.w[k][j];
        }
        vh.b[k] = mom * vh.b[k] + dh[k];
        net.hidden.b[k] -= lr * vh.b[k];
      }
    }
  }
  return net;
}

export function loss(bundle: Pick<Bundle, 'hidden' | 'out'>, data: Example[]): number {
  if (!data.length) return 0;
  let s = 0;
  for (const ex of data) {
    const { p } = forward(bundle, ex.x);
    for (let i = 0; i < p.length; i += 1) if (ex.target[i] > 0) s -= ex.target[i] * Math.log(Math.max(p[i], 1e-12));
  }
  return s / data.length;
}

export function probsOf(bundle: Bundle, raw: number[]): Record<Situation, number> {
  const { p } = forward(bundle, applyNorm(bundle, raw));
  return Object.fromEntries(SITUATIONS.map((name, i) => [name, p[i]])) as Record<Situation, number>;
}

export function normOf(rows: number[][]): { mean: number[]; std: number[] } {
  const n = rows.length;
  const d = rows[0].length;
  const mean = new Array<number>(d).fill(0);
  for (const row of rows) for (let i = 0; i < d; i += 1) mean[i] += row[i] / n;
  const std = new Array<number>(d).fill(0);
  for (const row of rows) for (let i = 0; i < d; i += 1) std[i] += (row[i] - mean[i]) ** 2 / n;
  return { mean, std: std.map((v) => Math.sqrt(v) || 1) };
}

/** Линейный классификатор на тех же входах: сравнение для записки, не для экрана. */
export function trainLinear(data: Example[], epochs: number, lr: number, seed = 2): Layer {
  let state = seed;
  const rnd = () => {
    state = (state * 1664525 + 1013904223) >>> 0;
    return state / 4294967296;
  };
  const d = data[0].x.length;
  const layer: Layer = {
    w: Array.from({ length: OUT }, () => Array.from({ length: d }, () => (rnd() * 2 - 1) * 0.1)),
    b: new Array<number>(OUT).fill(0),
  };
  const vw = zeros(OUT, d);
  const vb = new Array<number>(OUT).fill(0);
  for (let epoch = 0; epoch < epochs; epoch += 1) {
    for (const ex of data) {
      const p = softmax(layer.b.map((b, o) => b + dot(layer.w[o], ex.x)));
      const dz = p.map((v, o) => v - ex.target[o]);
      for (let o = 0; o < OUT; o += 1) {
        for (let j = 0; j < d; j += 1) {
          const g = dz[o] * ex.x[j];
          vw[o][j] = 0.9 * vw[o][j] + g;
          layer.w[o][j] -= lr * vw[o][j];
        }
        vb[o] = 0.9 * vb[o] + dz[o];
        layer.b[o] -= lr * vb[o];
      }
    }
  }
  return layer;
}

export function linearProbs(layer: Layer, x: number[]): number[] {
  return softmax(layer.b.map((b, o) => b + dot(layer.w[o], x)));
}
