export type VideoNumber = { label: string; value: number; unit: string };
export type VideoVector = { label: string; x: number; y: number };
export type VideoStep = {
  text: string;
  formula?: string;
  numbers: VideoNumber[];
  vectors: VideoVector[];
  duration: number;
};
export type VideoScene = { title: string; duration: number; steps: VideoStep[] };
export type CircuitValues = { U: number; R: number; I: number };

export const LOOP = { x1: 40, x2: 280, y1: 60, y2: 150 };
export const BAR_H = 84;
export const BAR_MAX = 10;

const SCENE_KEYS = ['title', 'duration', 'steps'];
const STEP_KEYS = ['text', 'formula', 'numbers', 'vectors', 'duration'];
const NUMBER_KEYS = ['label', 'value', 'unit'];
const VECTOR_KEYS = ['label', 'x', 'y'];
const UNSAFE_VIDEO_TEXT =
  /[<>`]|=>|\$\{|\b(?:script|javascript|canvas|getcontext|eval|alert|fetch|document|window|function|require|import|process|constructor|onerror|onload)\b/i;
/** В формуле можно `<` и `>` (например, «R вольтметра >> R»), остальные запреты те же. */
const UNSAFE_VIDEO_FORMULA =
  /`|=>|\$\{|\b(?:script|javascript|canvas|getcontext|eval|alert|fetch|document|window|function|require|import|process|constructor|onerror|onload)\b/i;

const isPlain = (v: unknown): v is Record<string, unknown> => !!v && typeof v === 'object' && !Array.isArray(v);
const hasOnlyKeys = (obj: Record<string, unknown>, allowed: string[]) => Object.keys(obj).every((key) => allowed.includes(key));
const finiteNumber = (v: unknown, max = 1e9): v is number =>
  typeof v === 'number' && Number.isFinite(v) && Math.abs(v) <= max;

function cleanText(v: unknown, max: number, formula = false): string | null {
  if (typeof v !== 'string') return null;
  const s = v.replace(/[\u0000-\u001f\u007f]/g, ' ').replace(/\s+/g, ' ').trim();
  if (!s || s.length > max) return null;
  if ((formula ? UNSAFE_VIDEO_FORMULA : UNSAFE_VIDEO_TEXT).test(s)) return null;
  return s;
}

function cleanUnit(v: unknown): string | null {
  if (v === undefined) return '';
  if (typeof v !== 'string') return null;
  const s = v.replace(/[\u0000-\u001f\u007f]/g, '').replace(/\s+/g, ' ').trim();
  if (s.length > 12 || UNSAFE_VIDEO_TEXT.test(s)) return null;
  return s;
}

/**
 * Единственная проверка сценария на клиенте: принимает только поля схемы,
 * отклоняет лишние ключи и кодоподобные строки, возвращает чистую сцену.
 */
export function readVideoScene(raw: unknown): VideoScene | null {
  if (!isPlain(raw) || !hasOnlyKeys(raw, SCENE_KEYS)) return null;
  const title = cleanText(raw.title, 120);
  if (title === null) return null;
  if (!Array.isArray(raw.steps) || raw.steps.length < 2 || raw.steps.length > 4) return null;
  const steps: VideoStep[] = [];
  for (const rawStep of raw.steps) {
    if (!isPlain(rawStep) || !hasOnlyKeys(rawStep, STEP_KEYS)) return null;
    if (rawStep.text !== undefined && typeof rawStep.text !== 'string') return null;
    if (rawStep.formula !== undefined && typeof rawStep.formula !== 'string') return null;
    const hasText = typeof rawStep.text === 'string' && rawStep.text.trim() !== '';
    const hasFormula = typeof rawStep.formula === 'string' && rawStep.formula.trim() !== '';
    if (!hasText && !hasFormula) return null;
    let text = '';
    if (hasText) {
      const t = cleanText(rawStep.text, 240);
      if (t === null) return null;
      text = t;
    }
    let formula: string | undefined;
    if (hasFormula) {
      const f = cleanText(rawStep.formula, 120, true);
      if (f === null) return null;
      formula = f;
    }
    const numbersRaw = rawStep.numbers === undefined ? [] : rawStep.numbers;
    const vectorsRaw = rawStep.vectors === undefined ? [] : rawStep.vectors;
    if (!Array.isArray(numbersRaw) || numbersRaw.length > 4) return null;
    if (!Array.isArray(vectorsRaw) || vectorsRaw.length > 4) return null;
    if (numbersRaw.length === 0 && vectorsRaw.length === 0) return null;
    const numbers: VideoNumber[] = [];
    for (const rawNumber of numbersRaw) {
      if (!isPlain(rawNumber) || !hasOnlyKeys(rawNumber, NUMBER_KEYS)) return null;
      const label = cleanText(rawNumber.label, 16);
      if (label === null || !finiteNumber(rawNumber.value)) return null;
      const unit = cleanUnit(rawNumber.unit);
      if (unit === null) return null;
      numbers.push({ label, value: Math.round(rawNumber.value * 1e6) / 1e6, unit });
    }
    const vectors: VideoVector[] = [];
    for (const rawVector of vectorsRaw) {
      if (!isPlain(rawVector) || !hasOnlyKeys(rawVector, VECTOR_KEYS)) return null;
      const label = cleanText(rawVector.label, 16);
      if (label === null || !finiteNumber(rawVector.x) || !finiteNumber(rawVector.y)) return null;
      vectors.push({ label, x: Math.round(rawVector.x * 1e6) / 1e6, y: Math.round(rawVector.y * 1e6) / 1e6 });
    }
    if (!finiteNumber(rawStep.duration, 30) || rawStep.duration < 1) return null;
    const duration = Math.round(rawStep.duration * 10) / 10;
    steps.push({ text, ...(formula !== undefined ? { formula } : {}), numbers, vectors, duration });
  }
  const total = Math.round(steps.reduce((sum, s) => sum + s.duration, 0) * 10) / 10;
  if (!finiteNumber(raw.duration, 120) || Math.abs(raw.duration - total) > 0.2) return null;
  return { title, duration: total, steps };
}

/** Числа с запятой, без хвостовых нулей: 0.225 → «0,225», 4.5 → «4,5». */
export function fmt(v: number, digits = 3) {
  const s = Math.abs(v).toFixed(digits).replace(/0+$/, '').replace(/\.$/, '');
  return `${v < 0 ? '−' : ''}${s.replace('.', ',')}`;
}

function numberIn(step: VideoStep, label: string, units: string[]) {
  const hit = step.numbers.find((n) => n.label.trim().toLowerCase() === label.toLowerCase() || units.includes(n.unit.trim()));
  return hit && Number.isFinite(hit.value) ? hit.value : undefined;
}

/** Числа шага для электрической цепи: U, R, I. Недостающее считается по закону Ома. */
export function circuitValues(step: VideoStep): CircuitValues | null {
  const U = numberIn(step, 'U', ['В', 'V']);
  const R = numberIn(step, 'R', ['Ом', 'Ω']);
  const I = numberIn(step, 'I', ['А', 'A']);
  if (U !== undefined && R !== undefined) return R > 0 ? { U: Math.abs(U), R: Math.abs(R), I: Math.abs(U) / Math.abs(R) } : null;
  if (U !== undefined && I !== undefined) return I !== 0 ? { U: Math.abs(U), R: Math.abs(U / I), I: Math.abs(I) } : null;
  if (I !== undefined && R !== undefined) return R > 0 ? { U: Math.abs(I * R), R: Math.abs(R), I: Math.abs(I) } : null;
  return null;
}

export function pointOnLoop(frac: number) {
  const w = LOOP.x2 - LOOP.x1;
  const h = LOOP.y2 - LOOP.y1;
  const len = 2 * (w + h);
  let d = (((frac % 1) + 1) % 1) * len;
  if (d < w) return { x: LOOP.x1 + d, y: LOOP.y1 };
  d -= w;
  if (d < h) return { x: LOOP.x2, y: LOOP.y1 + d };
  d -= h;
  if (d < w) return { x: LOOP.x2 - d, y: LOOP.y2 };
  d -= w;
  return { x: LOOP.x1, y: LOOP.y2 - d };
}

/** Положение бегущей точки тока: скорость растёт с силой тока. */
export function currentDot(time: number, current: number) {
  const phase = (time * (0.05 + Math.max(0, current) * 0.45)) % 1;
  return pointOnLoop(phase);
}

/** Доля заполнения столбика напряжения от 0 до 1. */
export function voltageBarFraction(voltage: number) {
  return Math.min(1, Math.max(0, voltage / BAR_MAX));
}

export function currentFor(voltage: number, resistance: number) {
  return resistance > 0 ? voltage / resistance : 0;
}

export function resistanceMax(resistance: number) {
  return Math.max(40, Math.ceil(resistance * 2));
}

export function stepAt(scene: VideoScene, time: number) {
  let acc = 0;
  for (let i = 0; i < scene.steps.length; i++) {
    const step = scene.steps[i];
    if (time < acc + step.duration) {
      const inStep = Math.max(0, time - acc);
      return { index: i, step, inStep, progress: step.duration > 0 ? Math.min(1, inStep / step.duration) : 1 };
    }
    acc += step.duration;
  }
  const index = scene.steps.length - 1;
  const step = scene.steps[index];
  return { index, step, inStep: step.duration, progress: 1 };
}

export type VectorArrowGeometry = {
  x0: number;
  y0: number;
  x1: number;
  y1: number;
  ax0: number;
  ay0: number;
  ax1: number;
  ay1: number;
  labelX: number;
  labelY: number;
};

/** Геометрия стрелки вектора для нижнего ряда сцены. */
export function vectorArrow(v: VideoVector, index: number): VectorArrowGeometry {
  const len = Math.hypot(v.x, v.y) || 1;
  const scale = 26 / Math.max(1, len);
  const x0 = 30 + index * 78;
  const y0 = 196;
  const x1 = x0 + v.x * scale;
  const y1 = y0 - v.y * scale;
  const ang = Math.atan2(y1 - y0, x1 - x0);
  const ax = (da: number) => x1 - 8 * Math.cos(ang + da);
  const ay = (da: number) => y1 - 8 * Math.sin(ang + da);
  return { x0, y0, x1, y1, ax0: ax(0.45), ay0: ay(0.45), ax1: ax(-0.45), ay1: ay(-0.45), labelX: x0, labelY: 208 };
}
