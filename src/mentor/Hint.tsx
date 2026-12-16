import { useEffect, useRef, useState } from 'react';
import { useReducedMotion } from '../motion';
import '../mentor.css';

/**
 * Мягкая смена подсказки на столе: новый текст сразу в потоке,
 * старый на 220 мс остаётся поверх него и растворяется. Макет не прыгает.
 */
export function HintText({ text }: { text: string }) {
  const reduced = useReducedMotion();
  const [previous, setPrevious] = useState<string | null>(null);
  const prevRef = useRef(text);
  const timerRef = useRef<number | null>(null);

  useEffect(() => {
    if (prevRef.current === text) return;
    const old = prevRef.current;
    prevRef.current = text;
    if (timerRef.current !== null) {
      window.clearTimeout(timerRef.current);
      timerRef.current = null;
    }
    if (reduced) {
      setPrevious(null);
      return;
    }
    setPrevious(old);
    timerRef.current = window.setTimeout(() => {
      timerRef.current = null;
      setPrevious(null);
    }, 220);
    return () => {
      if (timerRef.current !== null) {
        window.clearTimeout(timerRef.current);
        timerRef.current = null;
      }
    };
  }, [text, reduced]);

  return (
    <span className="hint-swap">
      {previous !== null && previous !== text && (
        <span className="hint-old" aria-hidden="true">
          {previous}
        </span>
      )}
      <span key={text} className="hint-new">
        {text}
      </span>
    </span>
  );
}
