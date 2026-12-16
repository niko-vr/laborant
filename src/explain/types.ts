import type { ComponentType } from 'react';
import type { Glossary } from './symbols';

export type Params = Record<string, number>;

export type Control = {
  key: string;
  label: string;
  min: number;
  max: number;
  step: number;
  unit?: string;
  /** Для переключателей: подпись каждого значения от min с шагом step. */
  options?: string[];
  /** Сколько знаков после запятой показывать. */
  digits?: number;
};

/** Главы урока: идут в этом порядке, каждая из 1–3 шагов. */
export type Chapter = 'явление' | 'просто' | 'формула' | 'пример' | 'главное';
export const CHAPTERS: Chapter[] = ['явление', 'просто', 'формула', 'пример', 'главное'];

export type Beat = {
  /** Субтитр и текст озвучки: 1–2 коротких предложения разговорным языком. */
  caption: string;
  /** Текст для озвучки, если он должен отличаться от субтитра (например, как читать формулу). */
  say?: string;
  /** Длительность. Если не задана — по длине текста (а при озвучке — до конца фразы). */
  ms?: number;
  /** Значения параметров на этом шаге. Не указанные берутся из initial. */
  params?: Params;
  chapter?: Chapter;
  /**
   * Что показать под сценой:
   *  scene   — только сцена и субтитр (по умолчанию);
   *  formula — формула крупно (`formula`), подсвечены `hl`, ниже легенда обозначений;
   *  example — задача: `given` (дано) и `steps` (решение по строкам, появляются по очереди);
   *  summary — карточка из `points`.
   */
  kind?: 'scene' | 'formula' | 'example' | 'summary';
  formula?: string;
  hl?: string[];
  given?: string[];
  steps?: string[];
  points?: string[];
};

export type Question = {
  q: string;
  options: string[];
  correct: number;
  /** Почему верный ответ верный — одно-два предложения. */
  why: string;
};

export type SceneProps = {
  params: Params;
  /** Время в секундах от начала шага (в истории) или от входа в режим «Сам». */
  t: number;
  /** Номер шага истории или null в режиме «Сам». */
  beat: number | null;
  /** Для сцен, где ученик тянет объект прямо на сцене. В истории не вызывается. */
  setParam: (key: string, value: number) => void;
};

export type Explainer = {
  id: string;
  grade: 'IX' | 'X' | 'XI';
  /** Номер темы программы. */
  theme: number;
  /** Пункт содержания программы, дословно. */
  title: string;
  /** Другие пункты той же темы, которые этот урок действительно разбирает. Тоже дословно. */
  also?: string[];
  initial: Params;
  beats: Beat[];
  controls: Control[];
  Scene: ComponentType<SceneProps>;
  /** Значения обозначений, которые в этом уроке отличаются от общего словаря или в нём отсутствуют. */
  glossary?: Glossary;
  /** «Проверь себя» после урока. */
  quiz?: Question[];
};
