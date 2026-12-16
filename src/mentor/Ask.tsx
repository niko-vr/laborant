import { useEffect, useRef, useState, type FormEvent, type KeyboardEvent } from 'react';
import { useReducedMotion } from '../motion';
import { Icon } from '../ui/Icon';
import { useSession } from '../class/session';
import { ExplainVideo } from '../mentor-video/ExplainVideo';
import { recordAsk } from './asks';
import { revealPerTick, splitWords } from './askPlan';

type Line = { id: number; role: 'you' | 'mentor'; text: string; streaming?: boolean };
type Status = 'idle' | 'thinking' | 'streaming' | 'done' | 'error';

const OFF = 'ИИ-наставник не подключён на этом адресе. Шаг на экране можно разобрать и без него.';
const TIMEOUT_MS = 12000;
const TICK_MS = 40;

/** Кнопка на уроке и на столе: вопрос уходит вместе с текущим шагом и показаниями. */
export function Ask({
  place,
  title,
  step,
  readings,
  variant = 'float',
}: {
  place: 'lesson' | 'bench';
  title: string;
  step: string;
  readings: string;
  /** На столе кнопка в потоке под шапкой, чтобы не закрывать приборы. */
  variant?: 'float' | 'bar';
}) {
  const [open, setOpen] = useState(false);
  const [question, setQuestion] = useState('');
  const [lines, setLines] = useState<Line[]>([]);
  const [status, setStatus] = useState<Status>('idle');
  const [error, setError] = useState('');
  const [lastQuestion, setLastQuestion] = useState('');
  const [asked, setAsked] = useState('');
  const inClass = useSession()?.role === 'student';
  const reduced = useReducedMotion();

  const busy = status === 'thinking' || status === 'streaming';
  const runRef = useRef(0);
  const idRef = useRef(0);
  const revealRef = useRef<number | null>(null);
  const timeoutRef = useRef<number | null>(null);
  const abortRef = useRef<AbortController | null>(null);
  const reducedRef = useRef(reduced);
  const logRef = useRef<HTMLDivElement | null>(null);
  const inputRef = useRef<HTMLInputElement | null>(null);

  useEffect(() => {
    reducedRef.current = reduced;
  }, [reduced]);

  const clearTimers = () => {
    if (revealRef.current !== null) {
      window.clearInterval(revealRef.current);
      revealRef.current = null;
    }
    if (timeoutRef.current !== null) {
      window.clearTimeout(timeoutRef.current);
      timeoutRef.current = null;
    }
  };

  useEffect(
    () => () => {
      if (revealRef.current !== null) window.clearInterval(revealRef.current);
      if (timeoutRef.current !== null) window.clearTimeout(timeoutRef.current);
      abortRef.current?.abort();
    },
    [],
  );

  useEffect(() => {
    const el = logRef.current;
    if (!el || !open) return;
    el.scrollTop = el.scrollHeight;
  }, [lines, status, open]);

  useEffect(() => {
    if (!open) return;
    const id = window.setTimeout(() => inputRef.current?.focus({ preventScroll: true }), 0);
    return () => window.clearTimeout(id);
  }, [open]);

  const nextId = () => {
    idRef.current += 1;
    return idRef.current;
  };

  async function ask(text: string) {
    const run = ++runRef.current;
    clearTimers();
    abortRef.current?.abort();
    const controller = new AbortController();
    abortRef.current = controller;
    setStatus('thinking');
    setError('');
    let timedOut = false;
    timeoutRef.current = window.setTimeout(() => {
      if (runRef.current !== run) return;
      timedOut = true;
      controller.abort();
    }, TIMEOUT_MS);

    try {
      const res = await fetch('/api/ask', {
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify({ place, title, step, readings, question: text }),
        signal: controller.signal,
      });
      if (runRef.current !== run) return;
      let data: { text?: string; error?: string } = {};
      try {
        data = (await res.json()) as { text?: string; error?: string };
      } catch {
        // Пустой или нечитаемый ответ — ниже покажем ошибку.
      }
      if (runRef.current !== run) return;
      clearTimers();

      if (data.error === 'not_configured' || res.status === 503) {
        setStatus('error');
        setError(OFF);
        return;
      }
      if (!res.ok || !data.text) {
        setStatus('error');
        setError(data.error && data.error !== 'not_configured' ? data.error : 'Наставник не ответил. Попробуй ещё раз.');
        return;
      }

      recordAsk(text);
      const full = data.text;
      const id = nextId();
      if (reducedRef.current) {
        setLines((list) => [...list, { id, role: 'mentor', text: full }]);
        setStatus('done');
        return;
      }

      const words = splitWords(full);
      const perTick = revealPerTick(words.length);
      let shown = Math.min(words.length, perTick);
      setLines((list) => [
        ...list,
        { id, role: 'mentor', text: words.slice(0, shown).join(''), streaming: shown < words.length },
      ]);
      if (shown >= words.length) {
        setStatus('done');
        return;
      }
      setStatus('streaming');
      revealRef.current = window.setInterval(() => {
        if (runRef.current !== run) {
          if (revealRef.current !== null) window.clearInterval(revealRef.current);
          revealRef.current = null;
          return;
        }
        shown = Math.min(words.length, shown + perTick);
        const next = words.slice(0, shown).join('');
        const finished = shown >= words.length;
        setLines((list) => list.map((line) => (line.id === id ? { ...line, text: next, streaming: !finished } : line)));
        if (finished) {
          if (revealRef.current !== null) {
            window.clearInterval(revealRef.current);
            revealRef.current = null;
          }
          setStatus('done');
        }
      }, TICK_MS);
    } catch {
      if (runRef.current !== run) return;
      clearTimers();
      if (timedOut) {
        setStatus('error');
        setError('Наставник долго не отвечает. Попробуй ещё раз.');
      } else if (!controller.signal.aborted) {
        setStatus('error');
        setError('Нет связи с наставником.');
      }
    }
  }

  function send(event: FormEvent) {
    event.preventDefault();
    const text = question.trim();
    if (!text || busy) return;
    setQuestion('');
    setLastQuestion(text);
    setAsked(text);
    setLines((list) => [...list, { id: nextId(), role: 'you', text }]);
    void ask(text);
  }

  function retry() {
    if (!lastQuestion || busy) return;
    void ask(lastQuestion);
  }

  function onKeyDown(event: KeyboardEvent<HTMLFormElement>) {
    if (event.key === 'Escape') {
      event.stopPropagation();
      setOpen(false);
    }
  }

  const statusText =
    status === 'thinking'
      ? 'Наставник думает…'
      : status === 'streaming'
        ? 'Наставник отвечает…'
        : status === 'done'
          ? 'Ответ готов.'
          : status === 'error'
            ? 'Ошибка наставника.'
            : '';

  return (
    <div className={variant === 'bar' ? 'ask-dock ask-bar' : 'ask-dock'}>
      {open && (
        <form className="ask-panel" onSubmit={send} onKeyDown={onKeyDown} data-state={status} aria-label="ИИ-наставник">
          <div className="ask-head">
            <b>ИИ-наставник</b>
            <button type="button" className="ask-close" onClick={() => setOpen(false)} aria-label="Закрыть ИИ-наставника">
              ×
            </button>
          </div>
          <p className="ask-step">{step || title}</p>
          <div className="ask-log" role="log" aria-busy={busy} data-state={status} ref={logRef}>
            {lines.length === 0 && status === 'idle' && (
              <div className="ask-empty">
                <span className="ask-empty-icon">
                  <Icon name="spark" size={14} />
                </span>
                <p>Спроси по этому шагу. Готовое число ИИ-наставник не называет.{inClass ? ' Наставник класса видит твои последние вопросы.' : ''}</p>
              </div>
            )}
            {lines.map((line) => (
              <p
                key={line.id}
                className={`${line.role === 'you' ? 'ask-you' : 'ask-mentor'}${line.streaming ? ' ask-streaming' : ''}`}
              >
                {line.text}
                {line.streaming && <span className="ask-caret" aria-hidden="true" />}
              </p>
            ))}
            {status === 'thinking' && (
              <div className="ask-thinking" aria-hidden="true">
                <span>Наставник думает</span>
                <span className="ask-thinking-dots">
                  <i />
                  <i />
                  <i />
                </span>
              </div>
            )}
            {status === 'error' && error && (
              <div className="ask-error" role="alert">
                <span className="ask-error-icon">
                  <Icon name="info" size={16} stroke={2.6} />
                </span>
                <div className="ask-error-body">
                  <p>{error}</p>
                  {lastQuestion && (
                    <button type="button" className="btn small ask-retry" onClick={retry} disabled={busy}>
                      <Icon name="replay" size={14} />
                      Повторить
                    </button>
                  )}
                </div>
              </div>
            )}
          </div>
          <ExplainVideo place={place} title={title} step={step} readings={readings} question={asked} />
          <span className="ask-sr" role="status" aria-live="polite">
            {statusText}
          </span>
          <div className="ask-row">
            <input
              ref={inputRef}
              className="ask-input"
              value={question}
              onChange={(e) => setQuestion(e.target.value)}
              placeholder="Что непонятно?"
              aria-label="Вопрос ИИ-наставнику"
              maxLength={400}
            />
            <button className="btn small" type="submit" disabled={busy || !question.trim()} aria-busy={busy}>
              Спросить
            </button>
          </div>
        </form>
      )}
      {!open && (
        <button
          type="button"
          className="ask-open"
          onClick={() => setOpen(true)}
          aria-label="Открыть ИИ-наставника"
          data-testid="mentor-open"
        >
          <Icon name="spark" size={18} />
          ИИ-наставник
        </button>
      )}
    </div>
  );
}
