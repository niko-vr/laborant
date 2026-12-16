import { describe, expect, it } from 'vitest';
import { checkPage, samplePage, upsert } from '../notebook';
import type { Reading } from '../types';
import { UNEVEN } from './uneven';
import { SEGMENT, allMarks, acceleration, lapsShown, markCheck, pathAt, segmentSpeeds, timeAt } from './uneven.physics';

const run = () => {
  const laps = lapsShown();
  return laps.reduce<Reading[]>((acc, t, i) => {
    const trial = String(i + 1);
    return upsert(upsert(acc, { key: 's', value: SEGMENT, trial }), { key: 't', value: t, trial });
  }, []);
};

describe('VII-4 неравномерное движение', () => {
  it('ускорение на желобе положительное и небольшое', () => {
    expect(acceleration()).toBeGreaterThan(0.4);
    expect(acceleration()).toBeLessThan(0.6);
  });

  it('скорости отрезков растут', () => {
    const times = [1, 2, 3].map((index) => timeAt(SEGMENT * index));
    const speeds = segmentSpeeds(times);
    expect(speeds).toHaveLength(3);
    expect(speeds[1]).toBeGreaterThan(speeds[0]);
    expect(speeds[2]).toBeGreaterThan(speeds[1]);
    expect(allMarks(times)).toBe(true);
  });

  it('раннее и позднее нажатие объясняются числом', () => {
    const early = markCheck(timeAt(0.2), 0);
    expect(early.ok).toBe(false);
    if (!early.ok) expect(early.error).toContain('Рано');
    const late = markCheck(timeAt(0.5), 0);
    expect(late.ok).toBe(false);
    if (!late.ok) expect(late.error).toContain('Поздно');
    expect(markCheck(timeAt(SEGMENT), 0).ok).toBe(true);
    expect(pathAt(timeAt(SEGMENT))).toBeCloseTo(SEGMENT, 3);
  });

  it('честная страница проходит, скорости растут', () => {
    const rs = run();
    const page = samplePage(UNEVEN.notebook, rs)!;
    const speeds = page.rows.map((r) => r.values.v);
    expect(speeds[1]).toBeGreaterThan(speeds[0]);
    expect(speeds[2]).toBeGreaterThan(speeds[1]);
    expect(checkPage(UNEVEN.notebook, page, rs).every((i) => i.ok)).toBe(true);
  });

  it('ошибка «время делить на путь» в последней строке ловится', () => {
    const rs = run();
    const page = samplePage(UNEVEN.notebook, rs, UNEVEN.slip)!;
    const items = checkPage(UNEVEN.notebook, page, rs);
    expect(items[2].ok).toBe(false);
    expect(items[0].ok && items[1].ok).toBe(true);
    expect(items[items.length - 1].ok).toBe(false);
  });
});
