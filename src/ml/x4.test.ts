import { describe, expect, it } from 'vitest';
import { checkEmf } from '../check/emf';
import { BUNDLE } from './bundle';
import { decide } from './decide';
import { rowsOf } from './dataset';
import { grid, sample, TEST_PHYS } from './generate';
import { features, samePage, type Row } from './round';

describe('x4 pages', () => {
  it('a correct source page passes the notebook check', () => {
    const s = sample({ emf: 4.5, internalR: 0.5, pos: [0.35, 0.7] });
    expect(s).not.toBeNull();
    const items = checkEmf(s!.pages.source, s!.journal);
    expect(items.filter((item) => item.label.startsWith('ЭДС') || item.label.startsWith('Опыт')).every((item) => item.ok)).toBe(true);
  });

  it('matching source and load pages are one row with both situations', () => {
    const aliased = grid([4.5], [0.5]).map(sample).find((s) => s && samePage(s.pages.source, s.pages.load));
    expect(aliased).toBeTruthy();
    const row = rowsOf([aliased!.phys]).find((item) => samePage(item.page, aliased!.pages.source));
    expect(row?.set).toEqual(expect.arrayContaining(['source', 'load']));
  });
});

describe('shipped net', () => {
  it('returns a distribution', () => {
    const s = sample({ emf: 4.5, internalR: 0.5, pos: [0.35, 0.7] })!;
    const call = decide(BUNDLE, features(s.pages.source));
    const sum = Object.values(call.probs).reduce((a, b) => a + b, 0);
    expect(sum).toBeCloseTo(1, 5);
    expect(call.named.length).toBeGreaterThan(0);
  });

  it('ties at least one aliased page of the bench source', () => {
    const hits = grid([4.5], [0.5])
      .map(sample)
      .filter((s): s is NonNullable<typeof s> => !!s && samePage(s.pages.source, s.pages.load))
      .map((s) => decide(BUNDLE, features(s.pages.source)))
      .filter((call) => call.tie && call.named.includes('source') && call.named.includes('load') && call.step);
    expect(hits.length).toBeGreaterThan(0);
  });

  it('finds aliased pages on sources that were not in training', () => {
    let n = 0;
    let hit = 0;
    for (const phys of TEST_PHYS) {
      const s = sample(phys);
      if (!s) continue;
      n += 1;
      if (samePage(s.pages.source, s.pages.load)) hit += 1;
    }
    expect(hit / n).toBeGreaterThan(0.3);
  });

  it('the order of the two trials does not change the call', () => {
    for (const phys of grid([4.5], [0.5])) {
      const s = sample(phys);
      if (!s) continue;
      const page = s.pages.source;
      const flipped = { e: page.e, rows: [page.rows[1], page.rows[0]] as typeof page.rows };
      expect(decide(BUNDLE, features(flipped)).named).toEqual(decide(BUNDLE, features(page)).named);
    }
  });

  it('an honest bench page written with the smaller current first is not read as a scale slip', () => {
    const page = { e: 4.5, rows: [{ I: 0.43, U: 4.3, r: 0.47 }, { I: 0.75, U: 4.1, r: 0.53 }] as [Row, Row] };
    const call = decide(BUNDLE, features(page));
    expect(call.named).not.toContain('scale');
    expect(call.named).toContain('source');
  });
});
