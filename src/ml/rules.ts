import type { NotebookPage, Situation } from './round';

/**
 * Правило по одной странице, без журнала стола.
 * Ничью объявить не может: одинаковые страницы оно всегда читает как «вольтметр на источнике».
 */
export function ruleCall(page: NotebookPage): Situation {
  const near = (a: number, b: number) => Math.abs(a - b) <= 0.1 + 1e-9;
  if (page.rows.some((row) => near(page.e, row.U))) return 'closed-e';
  const bad = (row: NotebookPage['rows'][number]) => {
    const expected = (page.e - row.U) / row.I;
    const tol = Math.max(0.02, 0.05 * Math.abs(expected));
    return Math.abs(row.r - expected) > tol;
  };
  const asUI = (row: NotebookPage['rows'][number]) => Math.abs(row.r - row.U / row.I) <= 0.05 * (row.U / row.I);
  if (page.rows.some((row) => bad(row) && asUI(row))) return 'ui';
  if (page.rows.some(bad)) return 'arith';
  return 'source';
}
