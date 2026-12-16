import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { circuitValues, currentDot, currentFor, pointOnLoop, readVideoScene, voltageBarFraction } from './videoScene';

const SAMPLE = JSON.parse(readFileSync(new URL('../mentor-video/sample.json', import.meta.url), 'utf8')) as {
  title: string;
  duration: number;
  steps: Record<string, unknown>[];
};

describe('сцена видео-объяснения', () => {
  it('проверяет схему в одном месте и отдаёт только разрешённые поля', () => {
    const scene = readVideoScene(SAMPLE);
    expect(scene).not.toBeNull();
    expect(scene?.title).toBe('Закон Ома: ток и сопротивление');
    expect(Object.keys(scene ?? {})).toEqual(['title', 'duration', 'steps']);
    for (const step of scene?.steps ?? []) {
      expect(Object.keys(step).every((k) => ['text', 'formula', 'numbers', 'vectors', 'duration'].includes(k))).toBe(true);
    }
  });

  it('отклоняет лишние поля и кодоподобные строки', () => {
    const steps = SAMPLE.steps;
    expect(readVideoScene({ ...SAMPLE, code: 'alert(1)' })).toBeNull();
    expect(
      readVideoScene({ ...SAMPLE, steps: [{ ...steps[0], script: 'document.body.innerHTML = ""' }, steps[1], steps[2]] }),
    ).toBeNull();
    expect(
      readVideoScene({ ...SAMPLE, steps: [{ ...steps[0], text: '<img src=x onerror=alert(1)>' }, steps[1], steps[2]] }),
    ).toBeNull();
    expect(
      readVideoScene({ ...SAMPLE, steps: [{ ...steps[0], formula: 'canvas.getContext("2d")' }, steps[1], steps[2]] }),
    ).toBeNull();
    expect(
      readVideoScene({
        ...SAMPLE,
        steps: [{ ...steps[0], vectors: [{ label: 'F', x: 0, y: 1, svg: '<svg onload=alert(1)>' }] }, steps[1], steps[2]],
      }),
    ).toBeNull();
    expect(readVideoScene({ ...SAMPLE, duration: 99 })).toBeNull();
  });

  it('считает ток и положение точки только по проверенным числам', () => {
    const scene = readVideoScene(SAMPLE);
    expect(scene).not.toBeNull();
    const step = scene!.steps[0];
    expect(circuitValues(step)).toEqual({ U: 4.5, R: 10, I: 0.45 });
    expect(currentFor(4.5, 20)).toBeCloseTo(0.225);
    expect(voltageBarFraction(4.5)).toBeCloseTo(0.45);
    expect(pointOnLoop(0)).toEqual({ x: 40, y: 60 });
    expect(currentDot(0, 0.45)).toEqual({ x: 40, y: 60 });
  });
});
