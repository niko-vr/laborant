import { useEffect, useRef, useState } from 'react';
import { api, type Hint, type Snapshot } from './api';
import { setSession, type Session } from './session';

/**
 * Ученик в классе: снимок стола уходит наставнику, когда меняется (не чаще раза в 1,2 с),
 * и раз в 5 с без изменений — чтобы было видно, что он в сети. В ответ приходят подсказки.
 */
export function useStudentSync(session: Session, snapshot: Snapshot) {
  const [hints, setHints] = useState<Hint[]>([]);
  const [incoming, setIncoming] = useState<Hint[]>([]);
  const snapRef = useRef(snapshot);
  snapRef.current = snapshot;

  useEffect(() => {
    if (session?.role !== 'student') return;
    let stop = false;
    let last = '';
    let lastAt = 0;
    let t = 0;
    const tick = async () => {
      if (stop) return;
      const text = JSON.stringify(snapRef.current);
      const now = Date.now();
      if (text !== last || now - lastAt > 5000) {
        try {
          const r = await api.sync(session.token, snapRef.current);
          last = text;
          lastAt = now;
          if (r.hints.length) {
            setHints((h) => [...r.hints, ...h].slice(0, 30));
            setIncoming((h) => [...h, ...r.hints]);
            try {
              navigator.vibrate?.([30, 60, 30]);
            } catch {
              /* нет вибрации */
            }
          }
        } catch (e) {
          if ((e as { status?: number }).status === 401) setSession(null);
        }
      }
      t = window.setTimeout(tick, 1200);
    };
    void tick();
    return () => {
      stop = true;
      window.clearTimeout(t);
    };
  }, [session]);

  return { hints, incoming, dismiss: (id: number) => setIncoming((h) => h.filter((x) => x.id !== id)) };
}
