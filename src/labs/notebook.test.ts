import { describe, expect, it } from 'vitest';
import { checkPage, samplePage, trials, upsert, type Notebook } from './notebook';
import type { Reading } from './types';

const HOOKE: Notebook = {
  columns: [
    { key: 'F', label: 'F', unit: 'Н', digits: 1, tol: 0.05 },
    { key: 'x', label: 'x', unit: 'см', digits: 1, tol: 0.05 },
  ],
  derived: [{ key: 'k', label: 'k', unit: 'Н/м', digits: 0, formula: 'k = \\frac{F}{x}', calc: (v) => (v.x > 0 ? v.F / (v.x / 100) : null) }],
  result: { key: 'kmean', label: '\\bar{k}', unit: 'Н/м', digits: 0, calc: (rows) => rows.reduce((s, r) => s + r.k, 0) / rows.length, truth: 40, rel: 0.08 },
  minRows: 3,
  conclusion: 'Сила упругости пропорциональна удлинению.',
};

const log = (rs: [string, number, string][]): Reading[] => rs.reduce<Reading[]>((acc, [key, value, trial]) => upsert(acc, { key, value, trial }), []);

const READ = log([
  ['F', 0.981, 'm=0.1'],
  ['x', 2.45, 'm=0.1'],
  ['F', 1.962, 'm=0.2'],
  ['x', 4.9, 'm=0.2'],
  ['F', 2.943, 'm=0.3'],
  ['x', 7.36, 'm=0.3'],
]);

describe('notebook', () => {
  it('upsert replaces the same key and trial', () => {
    const r = upsert(upsert([], { key: 'x', value: 1, trial: 'a' }), { key: 'x', value: 2, trial: 'a' });
    expect(r).toEqual([{ key: 'x', value: 2, trial: 'a' }]);
  });

  it('groups readings into complete trials', () => {
    expect(trials(HOOKE, READ).map((t) => t.trial)).toEqual(['m=0.1', 'm=0.2', 'm=0.3']);
    expect(trials(HOOKE, READ.slice(0, 3))).toHaveLength(1);
  });

  it('a page written from the readings passes', () => {
    const page = samplePage(HOOKE, READ)!;
    expect(page.rows).toHaveLength(3);
    expect(checkPage(HOOKE, page, READ).every((i) => i.ok)).toBe(true);
  });

  it('catches a misread scale, wrong arithmetic and a too short table', () => {
    const page = samplePage(HOOKE, READ, (p) => ({
      ...p,
      rows: [
        { values: { ...p.rows[0].values, x: 3.5 } },
        { values: { ...p.rows[1].values, k: 55 } },
      ],
    }))!;
    const items = checkPage(HOOKE, page, READ);
    expect(items[0].ok).toBe(false);
    expect(items[0].text.toLowerCase()).toContain('прибор показывал');
    expect(items[1].ok).toBe(false);
    expect(items[1].text.toLowerCase()).toContain('по твоим же числам');
    expect(items.find((i) => i.label === 'Опыты')?.ok).toBe(false);
  });

  it('flags a result far from the setup even when arithmetic is consistent', () => {
    const page = { rows: [{ values: { F: 1, x: 5, k: 20 } }, { values: { F: 2, x: 10, k: 20 } }, { values: { F: 3, x: 15, k: 20 } }], result: 20 };
    const res = checkPage(HOOKE, page, READ).at(-1)!;
    expect(res.ok).toBe(false);
  });

  it('shared readings without trial join every row', () => {
    const nb: Notebook = { columns: [{ key: 'x0', label: 'x_0', unit: 'см', digits: 1, tol: 0.05 }, { key: 'x', label: 'x', unit: 'см', digits: 1, tol: 0.05 }], minRows: 1, conclusion: '' };
    const rs = log([['x0', 1.2, ''], ['x', 3.6, 'a'], ['x', 6, 'b']]);
    expect(trials(nb, rs).map((t) => t.values.x0)).toEqual([1.2, 1.2]);
  });
});
