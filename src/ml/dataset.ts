import { SITUATIONS, features, pageKey, type NotebookPage, type Situation } from './round';
import { sample, type Phys } from './generate';
import { applyNorm, type Example } from './net';

export type Row = {
  page: NotebookPage;
  /** Ситуации, которые после округления дали эту страницу. */
  set: Situation[];
  x: number[];
};

/** Одна строка на округлённую страницу. В метке все ситуации, которые её породили в этой выборке. */
export function rowsOf(physList: Phys[]): Row[] {
  const groups = new Map<string, { page: NotebookPage; set: Set<Situation> }>();
  for (const phys of physList) {
    const s = sample(phys);
    if (!s) continue;
    for (const name of SITUATIONS) {
      const page = s.pages[name];
      const key = pageKey(page);
      const group = groups.get(key);
      if (group) group.set.add(name);
      else groups.set(key, { page, set: new Set([name]) });
    }
  }
  return [...groups.values()].map((group) => ({ page: group.page, set: [...group.set], x: features(group.page) }));
}

export function examples(rows: Row[], mean: number[], std: number[]): Example[] {
  return rows.map((row) => ({
    x: applyNorm({ mean, std }, row.x),
    target: SITUATIONS.map((name) => (row.set.includes(name) ? 1 / row.set.length : 0)),
  }));
}
