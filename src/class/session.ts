import { useEffect, useState } from 'react';

export type Session =
  | { role: 'student'; code: string; name: string; token: string; studentId: string }
  | { role: 'teacher'; code: string; teacherToken: string }
  | null;

const KEY = 'laborant:class';
const listeners = new Set<(s: Session) => void>();

function load(): Session {
  try {
    return JSON.parse(localStorage.getItem(KEY) ?? 'null') as Session;
  } catch {
    return null;
  }
}

let current: Session = load();

export function setSession(s: Session) {
  current = s;
  if (s) localStorage.setItem(KEY, JSON.stringify(s));
  else localStorage.removeItem(KEY);
  listeners.forEach((l) => l(s));
}

export function useSession(): Session {
  const [s, set] = useState<Session>(current);
  useEffect(() => {
    listeners.add(set);
    return () => void listeners.delete(set);
  }, []);
  return s;
}
