import { useEffect, useState } from 'react';

/** Что стол сообщает прямо сейчас: подсказка следующего шага и ошибка. Уходит наставнику. */
export type Live = { coach: string | null; fault: string | null };

let live: Live = { coach: null, fault: null };
const listeners = new Set<(l: Live) => void>();

export function reportLive(patch: Partial<Live>) {
  const next = { ...live, ...patch };
  if (next.coach === live.coach && next.fault === live.fault) return;
  live = next;
  listeners.forEach((l) => l(live));
}

export const getLive = () => live;

export function useLive(): Live {
  const [l, set] = useState(live);
  useEffect(() => {
    listeners.add(set);
    return () => void listeners.delete(set);
  }, []);
  return l;
}
