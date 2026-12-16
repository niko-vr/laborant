import { useEffect, useMemo, useRef, useState } from 'react';

const KEY = 'laborant:voice';

function pickVoice(): SpeechSynthesisVoice | null {
  if (typeof speechSynthesis === 'undefined') return null;
  const ru = speechSynthesis.getVoices().filter((v) => v.lang.toLowerCase().startsWith('ru'));
  return ru.find((v) => /google|milena|yandex|natural/i.test(v.name)) ?? ru[0] ?? null;
}

/** Озвучка урока голосом системы (ru-RU). Без русского голоса — `available: false`, урок идёт по таймеру. */
export function useVoice() {
  const [voice, setVoice] = useState<SpeechSynthesisVoice | null>(() => pickVoice());
  const [on, setOn] = useState(() => localStorage.getItem(KEY) !== '0');
  const busy = useRef(false);
  const pending = useRef<number | null>(null);
  const onRef = useRef(on);
  onRef.current = on;

  useEffect(() => {
    if (typeof speechSynthesis === 'undefined') return;
    const update = () => setVoice(pickVoice());
    // Голоса часто уже есть к моменту эффекта, а voiceschanged к этому времени уже прошёл.
    update();
    speechSynthesis.addEventListener('voiceschanged', update);
    return () => speechSynthesis.removeEventListener('voiceschanged', update);
  }, []);

  return useMemo(() => {
    const available = voice !== null;
    const stop = () => {
      busy.current = false;
      if (pending.current !== null) {
        window.clearTimeout(pending.current);
        pending.current = null;
      }
      if (typeof speechSynthesis !== 'undefined') speechSynthesis.cancel();
    };
    return {
      available,
      on: on && available,
      toggle: () => {
        const next = !on;
        localStorage.setItem(KEY, next ? '1' : '0');
        if (!next) stop();
        setOn(next);
      },
      say: (text: string) => {
        stop();
        if (!onRef.current || !voice) return;
        const u = new SpeechSynthesisUtterance(text);
        u.voice = voice;
        u.lang = voice.lang;
        u.rate = 1.03;
        u.onend = () => (busy.current = false);
        u.onerror = () => (busy.current = false);
        // Chrome теряет фразу, если speak() идёт в том же ходе, что и cancel().
        pending.current = window.setTimeout(() => {
          pending.current = null;
          if (!onRef.current) return;
          busy.current = true;
          speechSynthesis.speak(u);
        }, 50);
      },
      stop,
      speaking: () => busy.current,
    };
  }, [voice, on]);
}
