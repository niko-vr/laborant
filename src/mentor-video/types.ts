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

/** Проверка ответа перед показом: битый JSON не должен ломать страницу. */
export function isVideoScene(raw: unknown): raw is VideoScene {
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) return false;
  const s = raw as Partial<VideoScene>;
  if (typeof s.title !== 'string' || !s.title.trim()) return false;
  if (typeof s.duration !== 'number' || !Number.isFinite(s.duration)) return false;
  if (!Array.isArray(s.steps) || s.steps.length < 2 || s.steps.length > 4) return false;
  return s.steps.every((step) => {
    if (!step || typeof step !== 'object' || Array.isArray(step)) return false;
    const st = step as Partial<VideoStep>;
    if (typeof st.duration !== 'number' || !Number.isFinite(st.duration) || st.duration <= 0) return false;
    if (typeof st.text !== 'string' && typeof st.formula !== 'string') return false;
    const numbers = Array.isArray(st.numbers) ? st.numbers : [];
    const vectors = Array.isArray(st.vectors) ? st.vectors : [];
    if (numbers.length === 0 && vectors.length === 0) return false;
    const okNumbers = numbers.every(
      (n) => n && typeof n.label === 'string' && typeof n.value === 'number' && Number.isFinite(n.value),
    );
    const okVectors = vectors.every(
      (v) => v && typeof v.label === 'string' && typeof v.x === 'number' && typeof v.y === 'number' && Number.isFinite(v.x) && Number.isFinite(v.y),
    );
    return okNumbers && okVectors;
  });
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
