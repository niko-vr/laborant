import { describe, expect, it } from 'vitest';
import { checkPage, samplePage, upsert } from '../notebook';
import type { Reading } from '../types';
import { SCALE } from './scale';
import { INSTRUMENTS, divisionPrice, intervals, onDivision, priceByMarks } from './scale.physics';

const run = () =>
  INSTRUMENTS.reduce<Reading[]>((acc, item) => {
    const trial = item.trial;
    return upsert(upsert(upsert(acc, { key: 'N', value: intervals(item), trial }), { key: 'A', value: item.major, trial }), {
      key: 'x',
      value: item.pointer,
      trial,
    });
  }, []);

describe('VII-1 цена деления', () => {
  it('цена деления — одно деление, не интервал между подписями', () => {
    expect(INSTRUMENTS.map(divisionPrice)).toEqual([0.1, 4, 2]);
    expect(INSTRUMENTS.map(intervals)).toEqual([10, 5, 5]);
    for (const item of INSTRUMENTS) expect(priceByMarks(item)).toBeLessThan(item.minor);
  });

  it('указатель стоит на целом делении', () => {
    for (const item of INSTRUMENTS) expect(onDivision(item), item.id).toBe(true);
  });

  it('честная страница сходится', () => {
    const rs = run();
    const page = samplePage(SCALE.notebook, rs)!;
    expect(page.rows.map((r) => r.values.C)).toEqual([0.1, 4, 2]);
    expect(checkPage(SCALE.notebook, page, rs).every((i) => i.ok)).toBe(true);
  });

  it('интервал между подписями вместо цены деления не проходит', () => {
    const rs = run();
    const page = samplePage(SCALE.notebook, rs, SCALE.slip)!;
    const items = checkPage(SCALE.notebook, page, rs);
    expect(items[0].ok).toBe(false);
    expect(items[0].text).toContain('0{,}1');
    expect(items[1].ok && items[2].ok).toBe(true);
  });
});
