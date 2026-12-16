/** Страница X-4 после школьного округления: E и U до 0,1 В, I и r до 0,01. */
export type Row = { I: number; U: number; r: number };
export type NotebookPage = { e: number; rows: [Row, Row] };

export const SITUATIONS = ['source', 'load', 'closed-e', 'ui', 'scale', 'arith'] as const;
export type Situation = (typeof SITUATIONS)[number];

export const SITUATION_LABEL: Record<Situation, string> = {
  source: 'Вольтметр на клеммах источника',
  load: 'Вольтметр на нагрузке',
  'closed-e': 'В графу E записано напряжение под нагрузкой',
  ui: 'r записано как U/I',
  scale: 'Отсчёт снят с чужой ценой деления',
  arith: 'Арифметика r не сходится с формулой',
};

export const r1 = (x: number) => Math.round(x * 10) / 10;
export const r2 = (x: number) => Math.round(x * 100) / 100;

export function pageKey(p: NotebookPage): string {
  return [p.e, p.rows[0].I, p.rows[0].U, p.rows[0].r, p.rows[1].I, p.rows[1].U, p.rows[1].r].join('|');
}

export function samePage(a: NotebookPage, b: NotebookPage): boolean {
  return pageKey(a) === pageKey(b);
}

/** Семь чисел страницы, как их видит учитель без журнала стола. */
export function pageFromLoads(e: number | null, loads: { I: number; U: number }[]): NotebookPage | null {
  if (e === null || loads.length < 2) return null;
  const ee = r1(e);
  const rows = loads.slice(-2).map((l) => {
    const I = r2(l.I);
    const U = r1(l.U);
    if (!(I > 0)) return null;
    return { I, U, r: r2((ee - U) / I) };
  });
  if (!rows[0] || !rows[1]) return null;
  return { e: ee, rows: [rows[0], rows[1]] };
}

/**
 * Seven numbers in the order the net was trained on: the row with the larger current first.
 * Students may write the two trials in either order; the order itself carries no diagnosis.
 */
export function features(p: NotebookPage): number[] {
  const [a, b] = p.rows[0].I >= p.rows[1].I ? p.rows : [p.rows[1], p.rows[0]];
  return [p.e, a.I, a.U, a.r, b.I, b.U, b.r];
}
