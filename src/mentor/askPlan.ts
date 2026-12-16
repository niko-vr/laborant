/** Разбивает ответ наставника на слова с пробелами, чтобы показывать его по частям. */
export const splitWords = (text: string) => text.match(/\S+\s*/g) ?? [text];

/** Не больше 60 тиков показа: короткий ответ не мигает, длинный не длится дольше ~2,4 с. */
export const MAX_TICKS = 60;

export function revealPerTick(wordCount: number): number {
  return Math.max(1, Math.ceil(Math.max(1, wordCount) / MAX_TICKS));
}
