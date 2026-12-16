import { beforeEach, describe, expect, it } from 'vitest';
import { ASK_MAX, ASKS_KEPT, classAsks, currentAsks, recordAsk, resetAsks } from './asks';

describe('вопросы наставнику для сводки учителя', () => {
  beforeEach(() => resetAsks());

  it('хранит только последние вопросы без повторов', () => {
    ['а', 'б', 'а', 'в', 'г'].forEach(recordAsk);
    expect(currentAsks()).toEqual(['а', 'в', 'г']);
    expect(currentAsks()).toHaveLength(ASKS_KEPT);
  });

  it('обрезает длинный вопрос и пропускает пустой', () => {
    recordAsk('   ');
    recordAsk('x'.repeat(500));
    expect(currentAsks()).toHaveLength(1);
    expect(currentAsks()[0].length).toBe(ASK_MAX);
  });

  it('сводка по классу показывает только учеников с вопросами', () => {
    const rows = classAsks([
      { name: 'Аня', summary: { asks: ['Почему стрелка у нуля?'] } },
      { name: 'Боря', summary: null },
      { name: 'Вика', summary: {} },
      { name: 'Гена', summary: { asks: ['', 'Куда ставить вольтметр?'] } },
    ]);
    expect(rows).toEqual([
      { name: 'Аня', asks: ['Почему стрелка у нуля?'] },
      { name: 'Гена', asks: ['Куда ставить вольтметр?'] },
    ]);
  });
});
