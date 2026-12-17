import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { parseVideoScene } from './mentor.js';

const SAMPLE = JSON.parse(readFileSync(new URL('../src/mentor-video/sample.json', import.meta.url), 'utf8')) as {
  title: string;
  duration: number;
  steps: Record<string, unknown>[];
};

describe('Л41: разбор видео на сервере пропускает `<` и `>` только в формуле', () => {
  const steps = SAMPLE.steps;
  const bad = (patch: Record<string, unknown>) => JSON.stringify({ ...SAMPLE, ...patch });
  const withStep = (patch: Record<string, unknown>) => bad({ steps: [{ ...steps[0], ...patch }, steps[1], steps[2]] });

  it('принимает `<` и `>` в формуле', () => {
    expect(parseVideoScene(withStep({ formula: 'R вольтметра >> R' })).steps[0].formula).toBe('R вольтметра >> R');
    expect(parseVideoScene(withStep({ formula: 'R_в > R и U < E' })).steps[0].formula).toBe('R_в > R и U < E');
  });

  it('отклоняет `<` и `>` в тексте, заголовке, подписях и единицах', () => {
    expect(() => parseVideoScene(withStep({ text: 'R вольтметра >> R' }))).toThrow(/недопустимый текст/);
    expect(() => parseVideoScene(bad({ title: 'R >> R' }))).toThrow(/недопустимый текст/);
    expect(() => parseVideoScene(withStep({ numbers: [{ label: 'U>', value: 4.5, unit: 'В' }] }))).toThrow(/недопустимый текст/);
    expect(() => parseVideoScene(withStep({ numbers: [{ label: 'U', value: 4.5, unit: 'В>' }] }))).toThrow(/недопустимый текст/);
    expect(() => parseVideoScene(withStep({ vectors: [{ label: 'F>', x: 0, y: 1 }] }))).toThrow(/недопустимый текст/);
  });

  it('в формуле по-прежнему запрещает код и шаблонные строки', () => {
    expect(() => parseVideoScene(withStep({ formula: 'R `x`' }))).toThrow(/недопустимый текст/);
    expect(() => parseVideoScene(withStep({ formula: '${x}' }))).toThrow(/недопустимый текст/);
    expect(() => parseVideoScene(withStep({ formula: '() => fetch("/x")' }))).toThrow(/недопустимый текст/);
    expect(() => parseVideoScene(withStep({ formula: 'document.body.innerHTML = ""' }))).toThrow(/недопустимый текст/);
  });
});
