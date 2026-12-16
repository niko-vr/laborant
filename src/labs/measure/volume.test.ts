import { describe, expect, it } from 'vitest';
import { checkPage, samplePage } from '../notebook';
import { VOLUME } from './volume';
import { V1, V_BODY, VOLUME_TOLERANCE, levelVolume } from './volume.physics';

describe('VII-3 объём', () => {
  it('полное погружение поднимает воду на весь объём', () => {
    expect(levelVolume(1)).toBe(V1 + V_BODY);
    expect(levelVolume(0.5)).toBe(51);
    expect(levelVolume(0)).toBe(V1);
    expect(VOLUME_TOLERANCE).toBe(1);
  });

  it('честная страница даёт 18 см³', () => {
    const rs = [
      { key: 'v1', value: V1 },
      { key: 'v2', value: V1 + V_BODY },
    ];
    const page = samplePage(VOLUME.notebook, rs)!;
    expect(page.result).toBe(18);
    expect(checkPage(VOLUME.notebook, page, rs).every((i) => i.ok)).toBe(true);
  });

  it('конечный уровень вместо объёма тела не проходит', () => {
    const rs = [
      { key: 'v1', value: V1 },
      { key: 'v2', value: 60 },
    ];
    const page = samplePage(VOLUME.notebook, rs, VOLUME.slip)!;
    const items = checkPage(VOLUME.notebook, page, rs);
    expect(items[0].ok).toBe(false);
    expect(items[0].text).toContain('18');
    expect(items[items.length - 1].ok).toBe(false);
  });
});
