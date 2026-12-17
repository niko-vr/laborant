import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { readVideoScene } from './videoScene';

const SAMPLE = JSON.parse(readFileSync(new URL('../mentor-video/sample.json', import.meta.url), 'utf8')) as {
  title: string;
  duration: number;
  steps: Record<string, unknown>[];
};

describe('Л41: `<` и `>` в формуле видео-объяснения', () => {
  it('пропускает `<` и `>` в формуле и сохраняет её', () => {
    const steps = SAMPLE.steps;
    const withStep = (patch: Record<string, unknown>) => ({
      ...SAMPLE,
      steps: [{ ...steps[0], ...patch }, steps[1], steps[2]],
    });

    expect(readVideoScene(withStep({ formula: 'R вольтметра >> R' }))?.steps[0].formula).toBe('R вольтметра >> R');
    expect(readVideoScene(withStep({ formula: 'R_в > R и U < E' }))?.steps[0].formula).toBe('R_в > R и U < E');
  });

  it('по-прежнему режет `<` и `>` в тексте, заголовке, подписях и единицах', () => {
    const steps = SAMPLE.steps;
    const withStep = (patch: Record<string, unknown>) => ({
      ...SAMPLE,
      steps: [{ ...steps[0], ...patch }, steps[1], steps[2]],
    });

    expect(readVideoScene(withStep({ text: 'R вольтметра >> R' }))).toBeNull();
    expect(readVideoScene({ ...SAMPLE, title: 'R >> R' })).toBeNull();
    expect(readVideoScene(withStep({ numbers: [{ label: 'U>', value: 4.5, unit: 'В' }] }))).toBeNull();
    expect(readVideoScene(withStep({ numbers: [{ label: 'U', value: 4.5, unit: 'В>' }] }))).toBeNull();
    expect(readVideoScene(withStep({ vectors: [{ label: 'F>', x: 0, y: 1 }] }))).toBeNull();
  });

  it('в формуле по-прежнему запрещает код и шаблонные строки', () => {
    const steps = SAMPLE.steps;
    const withStep = (patch: Record<string, unknown>) => ({
      ...SAMPLE,
      steps: [{ ...steps[0], ...patch }, steps[1], steps[2]],
    });

    expect(readVideoScene(withStep({ formula: 'R `x`' }))).toBeNull();
    expect(readVideoScene(withStep({ formula: '${x}' }))).toBeNull();
    expect(readVideoScene(withStep({ formula: '() => fetch("/x")' }))).toBeNull();
    expect(readVideoScene(withStep({ formula: 'document.body.innerHTML = ""' }))).toBeNull();
  });
});
