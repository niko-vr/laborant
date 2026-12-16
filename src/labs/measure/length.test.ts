import { describe, expect, it } from 'vitest';
import { checkPage, samplePage } from '../notebook';
import { LENGTH } from './length';
import { BAR_LENGTH, OFFSET, TOLERANCE, barEdges, checkLength, lengthMm } from './length.physics';

const edges = barEdges();

describe('VII-2 длина', () => {
  it('длина — разность краёв, правый край один не равен длине', () => {
    expect(edges).toEqual({ left: OFFSET, right: 5.4, length: BAR_LENGTH });
    expect(checkLength(0.8, 5.4, edges.left, edges.right)).toEqual({ ok: true, length: 4.6 });
    expect(checkLength(0, 5.4, edges.left, edges.right).ok).toBe(false);
    expect(lengthMm(4.6)).toBe(46);
    expect(TOLERANCE).toBe(0.05);
  });

  it('полуделение ещё проходит, соседнее деление — нет', () => {
    expect(checkLength(0.8, 5.45, edges.left, edges.right).ok).toBe(true);
    expect(checkLength(0.8, 5.5, edges.left, edges.right).ok).toBe(false);
  });

  it('честная страница даёт 4,6 см', () => {
    const rs = [
      { key: 'l', value: edges.left },
      { key: 'r', value: edges.right },
    ];
    const page = samplePage(LENGTH.notebook, rs)!;
    expect(page.rows[0].values.L).toBe(4.6);
    expect(page.rows[0].values.mm).toBe(46);
    expect(page.result).toBe(4.6);
    expect(checkPage(LENGTH.notebook, page, rs).every((i) => i.ok)).toBe(true);
  });

  it('правый край вместо длины не проходит', () => {
    const rs = [
      { key: 'l', value: edges.left },
      { key: 'r', value: edges.right },
    ];
    const page = samplePage(LENGTH.notebook, rs, LENGTH.slip)!;
    const items = checkPage(LENGTH.notebook, page, rs);
    expect(items[0].ok).toBe(false);
    expect(items[0].text).toContain('4{,}6');
    expect(items[items.length - 1].ok).toBe(false);
  });
});
