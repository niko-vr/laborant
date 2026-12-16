/** Размер формулы за один замер: не больше max и не меньше min. */
export function fitFormulaSize(naturalWidth: number, containerWidth: number, max: number, min = 18): number {
  if (!Number.isFinite(naturalWidth) || !Number.isFinite(containerWidth) || containerWidth <= 0) return max;
  if (naturalWidth <= 0 || naturalWidth <= containerWidth) return max;
  return Math.max(min, Math.min(max, Math.floor((max * containerWidth) / naturalWidth)));
}
