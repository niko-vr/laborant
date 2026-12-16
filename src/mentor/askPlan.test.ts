import { describe, expect, it } from 'vitest';
import { MAX_TICKS, revealPerTick, splitWords } from './askPlan';

describe('показ ответа наставника по словам', () => {
  it('делит ответ на слова и сохраняет пробелы и знаки', () => {
    expect(splitWords('Стрелки движутся. Проверь цепь!')).toEqual(['Стрелки ', 'движутся. ', 'Проверь ', 'цепь!']);
    expect(splitWords('')).toEqual(['']);
  });

  it('показывает ответ не дольше 60 тиков и хотя бы по одному слову за тик', () => {
    for (let words = 1; words <= 300; words += 1) {
      const perTick = revealPerTick(words);
      expect(perTick).toBeGreaterThanOrEqual(1);
      expect(Math.ceil(words / perTick)).toBeLessThanOrEqual(MAX_TICKS);
    }
    expect(revealPerTick(1)).toBe(1);
    expect(revealPerTick(61)).toBe(2);
    expect(revealPerTick(121)).toBe(3);
  });
});
