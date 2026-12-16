import { useEffect, useRef, useState, type FormEvent } from 'react';
import { useMotion } from '../motion';
import { ExplainVideo } from '../mentor-video/ExplainVideo';
import {
  IDLE_MS,
  IDLE_SPEECH,
  doneSpeech,
  faultSpeech,
  type MentorSpeech,
} from './character';

type Line = { role: 'you' | 'mentor'; text: string };

const OFF = 'Наставник не подключён. Шаг на экране можно разобрать и без него.';
const COLLAPSED_KEY = 'laborant:mentor-collapsed';

function readCollapsed(): boolean {
  try {
    return typeof window !== 'undefined' && window.localStorage.getItem(COLLAPSED_KEY) === '1';
  } catch {
    return false;
  }
}

function LabFace({ size = 40 }: { size?: number }) {
  return (
    <svg className="mentor-face" width={size} height={size} viewBox="0 0 40 40" aria-hidden="true" focusable="false">
      <circle cx="20" cy="20" r="20" fill="#FFE7D6" />
      <path d="M7 39c1-7.5 6-11 13-11s12 3.5 13 11" fill="#fff" stroke="#221f1a" strokeWidth="1.6" />
      <path d="M17 28l3 5 3-5" fill="#9CC4FF" stroke="#221f1a" strokeWidth="1.2" strokeLinejoin="round" />
      <circle cx="20" cy="17.5" r="8" fill="#F4C7A1" stroke="#221f1a" strokeWidth="1.4" />
      <path d="M12 16c.6-4.4 3.7-7 8-7s7.4 2.6 8 7c-2.3-1.7-4.6-2.4-8-2.4s-5.7.7-8 2.4z" fill="#3A3732" />
      <circle cx="16.8" cy="17.8" r="2.4" fill="#fff" stroke="#221f1a" strokeWidth="1.2" />
      <circle cx="23.2" cy="17.8" r="2.4" fill="#fff" stroke="#221f1a" strokeWidth="1.2" />
      <path d="M19.2 17.8h1.6" stroke="#221f1a" strokeWidth="1.2" />
      <circle cx="16.8" cy="17.8" r=".9" fill="#221f1a" />
      <circle cx="23.2" cy="17.8" r=".9" fill="#221f1a" />
      <path d="M17.8 22c1.4 1 3 .9 4.4 0" fill="none" stroke="#221f1a" strokeWidth="1.3" strokeLinecap="round" />
    </svg>
  );
}

/**
 * Персонаж «Лаборант» в углу стола: сам говорит по состоянию решателя,
 * по клику открывает чат в режиме «подсказывает, но не отвечает».
 * Без ключа молчит и не мешает работать.
 */
export function MentorCharacter({
  available,
  title,
  step,
  readings,
  labId,
  fault,
  ready,
}: {
  available: boolean;
  title: string;
  step: string;
  readings: string;
  labId: string;
  fault: string | null;
  ready: boolean;
}) {
  const { reduced } = useMotion();
  const [open, setOpen] = useState(false);
  const [collapsed, setCollapsed] = useState(readCollapsed);
  const [speech, setSpeech] = useState<MentorSpeech | null>(null);
  const [question, setQuestion] = useState('');
  const [lines, setLines] = useState<Line[]>([]);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const prevFault = useRef<string | null>(null);
  const wasReady = useRef(false);
  const speechRef = useRef<MentorSpeech | null>(null);

  useEffect(() => {
    speechRef.current = speech;
  }, [speech]);

  // Реакция на ошибку решателя: вопрос вместо старой подсказки «исправь соединение».
  useEffect(() => {
    if (!available) {
      setSpeech(null);
      prevFault.current = null;
      return;
    }
    if (fault && fault !== prevFault.current) {
      setSpeech(faultSpeech(fault));
    } else if (!fault && prevFault.current) {
      setSpeech((s) => (s?.kind === 'fault' ? null : s));
    }
    prevFault.current = fault;
  }, [fault, available]);

  // Реакция на верный результат: короткая похвала и объяснение.
  useEffect(() => {
    if (!available) {
      wasReady.current = false;
      return;
    }
    if (ready && !wasReady.current && !fault) {
      setSpeech(doneSpeech(labId));
    } else if (!ready && wasReady.current) {
      setSpeech((s) => (s?.kind === 'done' || s?.kind === 'idle' ? null : s));
    }
    wasReady.current = ready;
  }, [ready, fault, available, labId]);

  // Через 2 минуты бездействия спрашивает «Нужна подсказка?».
  useEffect(() => {
    if (!available || open || collapsed) {
      setSpeech((s) => (s?.kind === 'idle' ? null : s));
      return;
    }
    let timer = 0;
    const arm = () => {
      window.clearTimeout(timer);
      timer = window.setTimeout(() => {
        if (document.visibilityState === 'hidden') return;
        if (!speechRef.current) setSpeech(IDLE_SPEECH);
      }, IDLE_MS);
    };
    const onActivity = () => {
      setSpeech((s) => (s?.kind === 'idle' ? null : s));
      arm();
    };
    arm();
    const events: (keyof WindowEventMap)[] = ['pointerdown', 'keydown', 'input', 'change', 'scroll'];
    for (const ev of events) window.addEventListener(ev, onActivity, true);
    return () => {
      window.clearTimeout(timer);
      for (const ev of events) window.removeEventListener(ev, onActivity, true);
    };
  }, [available, open, collapsed]);

  function toggleCollapsed() {
    setCollapsed((c) => {
      const next = !c;
      try {
        window.localStorage.setItem(COLLAPSED_KEY, next ? '1' : '0');
      } catch {
        /* localStorage может быть недоступен */
      }
      return next;
    });
  }

  async function send(event: FormEvent) {
    event.preventDefault();
    const text = question.trim();
    if (!text || busy) return;
    if (!available) {
      setError(OFF);
      return;
    }
    setQuestion('');
    setError('');
    setLines((list) => [...list, { role: 'you', text }]);
    setBusy(true);
    try {
      const res = await fetch('/api/ask', {
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify({ place: 'bench', title, step, readings, question: text }),
      });
      const data = (await res.json()) as { text?: string; error?: string };
      if (data.error === 'not_configured' || res.status === 503) {
        setError(OFF);
        return;
      }
      if (!res.ok || !data.text) {
        setError(data.error && data.error !== 'not_configured' ? data.error : 'Наставник не ответил. Попробуй ещё раз.');
        return;
      }
      setLines((list) => [...list, { role: 'mentor', text: data.text! }]);
    } catch {
      setError('Нет связи с наставником.');
    } finally {
      setBusy(false);
    }
  }

  const lastQuestion = [...lines].reverse().find((l) => l.role === 'you')?.text ?? '';

  return (
    <div
      className={`mentor-corner${collapsed ? ' is-collapsed' : ''}${reduced ? ' is-reduced' : ''}`}
      data-testid="mentor-character"
    >
      {open && (
        <form className="ask-panel mentor-chat" onSubmit={send} role="dialog" aria-label="Чат с Лаборантом">
          <div className="ask-head">
            <div className="mentor-chat-title">
              <LabFace size={30} />
              <b>Лаборант</b>
              <span className="mentor-role">подсказки, не ответы</span>
            </div>
            <button type="button" className="ask-close" onClick={() => setOpen(false)} aria-label="Закрыть чат Лаборанта">
              ×
            </button>
          </div>
          {available ? (
            <div className="ask-log" role="log">
              {lines.length === 0 && <p className="muted">Спроси по этому шагу. Готовое число Лаборант не называет — только наводящие вопросы и подсказки.</p>}
              {lines.map((line, i) => (
                <p key={i} className={line.role === 'you' ? 'ask-you' : 'ask-mentor'}>
                  {line.text}
                </p>
              ))}
            </div>
          ) : (
            <p className="ask-off">{OFF}</p>
          )}
          <ExplainVideo place="bench" title={title} step={step} readings={readings} question={lastQuestion} />
          {available && error && error !== OFF && <p className="ask-error">{error}</p>}
          {available && (
            <div className="ask-row">
              <input
                className="ask-input"
                value={question}
                onChange={(e) => setQuestion(e.target.value)}
                placeholder="Что непонятно?"
                aria-label="Вопрос Лаборанту"
                maxLength={400}
              />
              <button className="btn small" type="submit" disabled={busy || !question.trim()}>
                {busy ? '…' : 'Спросить'}
              </button>
            </div>
          )}
        </form>
      )}

      {!open && !collapsed && speech && (
        <div className="mentor-say" role="status" aria-live="polite" data-kind={speech.kind}>
          <p>{speech.text}</p>
          <button
            type="button"
            className="mentor-say-close"
            onClick={() => setSpeech(null)}
            aria-label="Скрыть подсказку Лаборанта"
          >
            ×
          </button>
        </div>
      )}

      <div className="mentor-id">
        <button
          type="button"
          className="mentor-fold"
          onClick={toggleCollapsed}
          aria-label={collapsed ? 'Развернуть Лаборанта' : 'Свернуть Лаборанта'}
          aria-expanded={!collapsed}
        >
          {collapsed ? '+' : '−'}
        </button>
        <button
          type="button"
          className="mentor-avatar"
          onClick={() => setOpen(true)}
          aria-label="Открыть наставника «Лаборант»"
          aria-haspopup="dialog"
          data-testid="mentor-open"
        >
          <LabFace size={40} />
          {!collapsed && <span className="mentor-name">Лаборант</span>}
        </button>
      </div>
    </div>
  );
}
