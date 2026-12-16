import { describe, expect, it } from 'vitest';
import { pageFromOcr } from './ocr';

const X4 = {
  columns: [
    { key: 'E', digits: 1 },
    { key: 'I', digits: 2 },
    { key: 'U', digits: 1 },
  ],
  derived: [{ key: 'r', digits: 2 }],
  minRows: 2,
};

describe('pageFromOcr', () => {
  it('берёт строки с E, I, U и r и понимает запятую', () => {
    const page = pageFromOcr('4,5  0,75  4,1  0,53\n4,5  0,60  4,2  0,50', X4);
    expect(page.readable).toBe(true);
    expect(page.rows).toEqual([
      { values: { E: 4.5, I: 0.75, U: 4.1, r: 0.53 } },
      { values: { E: 4.5, I: 0.6, U: 4.2, r: 0.5 } },
    ]);
  });

  it('отбрасывает номер строки, если чисел на одно больше', () => {
    const page = pageFromOcr('1  4.5  0.75  4.1  0.53\n2  4.5  0.60  4.2  0.50', X4);
    expect(page.rows[0].values).toEqual({ E: 4.5, I: 0.75, U: 4.1, r: 0.53 });
  });

  it('режет строку, в которой распознаватель склеил числа', () => {
    const page = pageFromOcr('4,50,754,10,53\n4,50,604,20,50', X4);
    expect(page.rows).toEqual([
      { values: { E: 4.5, I: 0.75, U: 4.1, r: 0.53 } },
      { values: { E: 4.5, I: 0.6, U: 4.2, r: 0.5 } },
    ]);
  });

  it('принимает строку без посчитанного r', () => {
    const page = pageFromOcr('4,5 0,75 4,1\n4,5 0,60 4,2', X4);
    expect(page.readable).toBe(true);
    expect(page.rows[0].values).toEqual({ E: 4.5, I: 0.75, U: 4.1 });
  });

  it('не считает страницей обрывки', () => {
    expect(pageFromOcr('привет\n4,5', X4).readable).toBe(false);
  });

  it('берёт одинокое число внизу как итог, если он есть в тетради', () => {
    const page = pageFromOcr('0,98  2,5\n1,96  4,9\n2,94  7,4\n40', {
      columns: [
        { key: 'F', digits: 2 },
        { key: 'x', digits: 1 },
      ],
      minRows: 3,
      result: { key: 'kmean' },
    });
    expect(page.result).toBe(40);
    expect(page.rows).toHaveLength(3);
  });
});
