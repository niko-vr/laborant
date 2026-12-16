import { useEffect, useState } from 'react';

/** Сколько последних вопросов ученика видит учитель класса. */
export const ASKS_KEPT = 3;
/** Вопрос в сводке обрезается, чтобы снимок стола оставался маленьким. */
export const ASK_MAX = 120;

let asks: string[] = [];
const listeners = new Set<(list: string[]) => void>();

function clip(text: string) {
  const s = text.replace(/\s+/g, ' ').trim();
  return s.length > ASK_MAX ? `${s.slice(0, ASK_MAX - 1)}…` : s;
}

/** Запомнить вопрос, на который наставник ответил. Хранится только в памяти вкладки. */
export function recordAsk(text: string) {
  const s = clip(text);
  if (!s) return;
  asks = [...asks.filter((q) => q !== s), s].slice(-ASKS_KEPT);
  listeners.forEach((l) => l(asks));
}

export function currentAsks(): string[] {
  return asks;
}

export function resetAsks() {
  asks = [];
  listeners.forEach((l) => l(asks));
}

export function useAsks(): string[] {
  const [list, set] = useState<string[]>(asks);
  useEffect(() => {
    listeners.add(set);
    set(asks);
    return () => void listeners.delete(set);
  }, []);
  return list;
}

/** Сводка для учителя: кто о чём спрашивал наставника (только ученики с вопросами). */
export function classAsks(students: { name: string; summary: { asks?: string[] } | null }[]) {
  return students
    .map((s) => ({ name: s.name, asks: (s.summary?.asks ?? []).filter((q) => typeof q === 'string' && q.trim()).slice(-ASKS_KEPT) }))
    .filter((row) => row.asks.length > 0);
}
