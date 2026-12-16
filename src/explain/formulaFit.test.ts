import { describe, expect, it } from 'vitest';
import { fitFormulaSize } from './formulaFit';

describe('подгонка формулы под ширину карточки', () => {
  it('оставляет максимальный размер, если формула помещается', () => {
    expect(fitFormulaSize(240, 360, 30)).toBe(30);
    expect(fitFormulaSize(360, 360, 30)).toBe(30);
    expect(fitFormulaSize(0, 360, 30)).toBe(30);
  });

  it('уменьшает размер пропорционально ширине и не опускается ниже минимума', () => {
    expect(fitFormulaSize(400, 300, 30)).toBe(22);
    expect(fitFormulaSize(600, 300, 30)).toBe(18);
    expect(fitFormulaSize(480, 312, 38)).toBe(24);
    expect(fitFormulaSize(5000, 200, 30)).toBe(18);
  });

  it('на пустом или неизвестном контейнере возвращает максимум', () => {
    expect(fitFormulaSize(400, 0, 30)).toBe(30);
    expect(fitFormulaSize(Number.NaN, 300, 30)).toBe(30);
  });
});
