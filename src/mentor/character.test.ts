import { describe, expect, it } from 'vitest';
import { IDLE_MS, IDLE_SPEECH, characterLine, doneSpeech, faultSpeech } from './character';

describe('Лаборант: реплики персонажа', () => {
  it('на ошибку решателя задаёт наводящий вопрос, а не даёт готовый ответ', () => {
    const line = faultSpeech('Ток почти не идёт.');
    expect(line.kind).toBe('fault');
    expect(line.text).toContain('Ток почти не идёт');
    expect(line.text).toMatch(/Как думаешь.*\?$/);
    expect(line.text).not.toMatch(/0,815|4,09/);
  });

  it('на верной цепи X № 4 хвалит и объясняет, почему она работает', () => {
    const line = doneSpeech('x-4');
    expect(line.kind).toBe('done');
    expect(line.text).toContain('Отлично!');
    expect(line.text).toContain('вольтметр стоит на клеммах источника');
    expect(line.text).toContain('Проверить тетрадь');
  });

  it('для неэлектрического стола не говорит про цепь', () => {
    const line = doneSpeech('i-1');
    expect(line.kind).toBe('done');
    expect(line.text).not.toContain('Цепь');
    expect(line.text).toContain('Отлично!');
  });

  it('ошибка важнее готового результата; без ошибки и без готовности молчит', () => {
    expect(characterLine('Вольтметр стоит не на источнике', true, 'x-4')?.kind).toBe('fault');
    expect(characterLine(null, true, 'x-4')?.kind).toBe('done');
    expect(characterLine(null, false, 'x-4')).toBeNull();
  });

  it('через две минуты бездействия спрашивает «Нужна подсказка?»', () => {
    expect(IDLE_MS).toBe(120_000);
    expect(IDLE_SPEECH).toEqual({ kind: 'idle', text: 'Нужна подсказка?' });
  });
});
