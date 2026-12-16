import { bindSketch, type Sketch } from './sketches';
import type { Beat, Control, Explainer, Question } from './types';
import type { Glossary } from './symbols';

export type LessonSpec = {
  id: string;
  grade: 'IX' | 'X' | 'XI';
  theme: number;
  /** Пункт программы дословно. */
  title: string;
  sketch: Sketch;
  /** Два шага «явление» и два «простыми словами», без формул в долларах. */
  phenomenon: [string, string];
  plain: [string, string];
  /** Подпись под формулой, без долларов. */
  formulaCaption: string;
  formula: string;
  hl: string[];
  exampleCaption: string;
  given: string[];
  steps: string[];
  points: string[];
  quiz: Question[];
  glossary?: Glossary;
  controls?: Control[];
};

/** Собирает полный урок: пять глав по порядку, сцена и проверка. */
export function makeLesson(spec: LessonSpec): Explainer {
  const controls = spec.controls ?? [];
  const initial: Record<string, number> = {};
  for (const c of controls) initial[c.key] = Math.min(c.max, Math.max(c.min, (c.min + c.max) / 2));
  const beats: Beat[] = [
    { chapter: 'явление', caption: spec.phenomenon[0] },
    { chapter: 'явление', caption: spec.phenomenon[1] },
    { chapter: 'просто', caption: spec.plain[0] },
    { chapter: 'просто', caption: spec.plain[1] },
    { chapter: 'формула', kind: 'formula', caption: spec.formulaCaption, formula: spec.formula, hl: spec.hl },
    { chapter: 'пример', kind: 'example', caption: spec.exampleCaption, given: spec.given, steps: spec.steps },
    { chapter: 'главное', kind: 'summary', caption: 'Что запомнить.', points: spec.points },
  ];
  return {
    id: spec.id,
    grade: spec.grade,
    theme: spec.theme,
    title: spec.title,
    initial,
    beats,
    controls,
    Scene: bindSketch(spec.sketch, spec.title),
    glossary: spec.glossary,
    quiz: spec.quiz,
  };
}
