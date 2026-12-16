import { describe, expect, it } from 'vitest';
import { THEMES } from '../data/themes';
import { symbolsOf } from './math';
import { beatSeconds } from './Player';
import { EXPLAINERS } from './registry';
import { meaningOf } from './symbols';
import { CHAPTERS, type Explainer } from './types';

const isLesson = (e: Explainer) => e.beats.some((b) => b.chapter);

it('every program item is its own lesson or named inside one', () => {
  const covered = new Set(EXPLAINERS.flatMap((e) => [`${e.grade}:${e.title}`, ...(e.also ?? []).map((a) => `${e.grade}:${a}`)]));
  const missing: string[] = [];
  for (const grade of ['IX', 'X', 'XI'] as const) {
    for (const theme of THEMES[grade]) {
      for (const item of theme.items ?? []) {
        if (!covered.has(`${grade}:${item}`)) missing.push(`${grade} ${theme.n}. ${item}`);
      }
    }
  }
  expect(missing).toEqual([]);
});

it('every explainer is a full lesson', () => {
  expect(EXPLAINERS.filter((e) => !isLesson(e)).map((e) => e.id)).toEqual([]);
});

/** Все формулы урока: крупные, в примерах, внутри $…$ в тексте. */
function formulasOf(e: Explainer): string[] {
  const out: string[] = [];
  const inline = (s: string) => out.push(...[...s.matchAll(/\$([^$]+)\$/g)].map((m) => m[1]));
  for (const b of e.beats) {
    if (b.formula) out.push(b.formula);
    out.push(...(b.given ?? []), ...(b.steps ?? []));
    inline(b.caption);
    for (const p of b.points ?? []) inline(p);
  }
  for (const q of e.quiz ?? []) [q.q, q.why, ...q.options].forEach(inline);
  return out;
}

describe('explainers', () => {
  it('have unique ids', () => {
    const ids = EXPLAINERS.map((e) => e.id);
    expect(new Set(ids).size).toBe(ids.length);
  });

  it('does not claim the same program item twice', () => {
    const seen = new Map<string, string>();
    for (const e of EXPLAINERS) {
      for (const item of [e.title, ...(e.also ?? [])]) {
        const key = `${e.grade}:${item}`;
        expect(seen.get(key), key).toBeUndefined();
        seen.set(key, e.id);
      }
    }
  });

  for (const e of EXPLAINERS) {
    describe(e.id, () => {
      it('title is a verbatim program item of its theme', () => {
        const theme = THEMES[e.grade].find((th) => th.n === e.theme);
        expect(theme, `theme ${e.grade}.${e.theme}`).toBeDefined();
        expect(theme!.items).toContain(e.title);
        for (const extra of e.also ?? []) expect(theme!.items, extra).toContain(extra);
      });

      it('beats are timed and use known params', () => {
        expect(e.beats.length).toBeGreaterThanOrEqual(3);
        for (const b of e.beats) {
          expect(beatSeconds(b)).toBeGreaterThanOrEqual(2);
          for (const k of Object.keys(b.params ?? {})) expect(e.initial).toHaveProperty(k);
        }
      });

      it('controls start inside their range', () => {
        for (const c of e.controls) {
          expect(e.initial).toHaveProperty(c.key);
          expect(e.initial[c.key]).toBeGreaterThanOrEqual(c.min);
          expect(e.initial[c.key]).toBeLessThanOrEqual(c.max);
        }
      });

      if (isLesson(e)) {
        it('lesson: all five chapters in order', () => {
          const seq = e.beats.map((b) => b.chapter);
          expect(seq.every(Boolean), 'every beat has a chapter').toBe(true);
          const order = seq.map((c) => CHAPTERS.indexOf(c!));
          expect([...order].sort((a, b) => a - b)).toEqual(order);
          expect(new Set(seq)).toEqual(new Set(CHAPTERS));
        });

        it('lesson: captions are short spoken sentences', () => {
          for (const b of e.beats) {
            expect(b.caption.length, b.caption).toBeLessThanOrEqual(170);
            if (b.caption.includes('$')) expect(b.say, `say for: ${b.caption}`).toBeTruthy();
          }
        });

        it('lesson: formula, example and summary beats have content', () => {
          for (const b of e.beats) {
            if (b.kind === 'formula') expect(b.formula).toBeTruthy();
            if (b.kind === 'example') expect(b.steps?.length).toBeGreaterThanOrEqual(2);
            if (b.kind === 'summary') expect(b.points?.length).toBeGreaterThanOrEqual(2);
          }
          expect(e.beats.some((b) => b.kind === 'formula')).toBe(true);
          expect(e.beats.some((b) => b.kind === 'example')).toBe(true);
          expect(e.beats.some((b) => b.kind === 'summary')).toBe(true);
        });

        it('lesson: every symbol in every formula has a meaning', () => {
          const missing = formulasOf(e)
            .flatMap(symbolsOf)
            .filter((s) => !meaningOf(s, e.glossary));
          expect([...new Set(missing)]).toEqual([]);
        });

        it('lesson: quiz has 2–4 well-formed questions', () => {
          expect(e.quiz?.length ?? 0).toBeGreaterThanOrEqual(2);
          for (const q of e.quiz ?? []) {
            expect(q.options.length).toBeGreaterThanOrEqual(2);
            expect(q.correct).toBeGreaterThanOrEqual(0);
            expect(q.correct).toBeLessThan(q.options.length);
            expect(q.why.length).toBeGreaterThan(10);
          }
        });
      }
    });
  }
});
