import { useEffect, useRef, useState, type FormEvent, type KeyboardEvent } from 'react';
import { useReducedMotion } from '../motion';
import { Icon } from '../ui/Icon';
import { useSession } from '../class/session';
import { ExplainVideo } from '../mentor-video/ExplainVideo';
import {
  ASK_EXAMPLE_ANSWER,
  createAskFlow,
  initialAskState,
  showExampleButton,
  type AskFlow,
  type AskState,
} from './askFlow';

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
  const [state, setState] = useState<AskState>(initialAskState);
  const [lastQuestion, setLastQuestion] = useState('');
  const [asked, setAsked] = useState('');
  const inClass = useSession()?.role === 'student';
  const reduced = useReducedMotion();

  const busy = state.status === 'thinking' || state.status === 'streaming';
  const flowRef = useRef<AskFlow | null>(null);
  const reducedRef = useRef(reduced);
  const contextRef = useRef({ place, title, step, readings });
  const logRef = useRef<HTMLDivElement | null>(null);
  const inputRef = useRef<HTMLInputElement | null>(null);

  contextRef.current = { place, title, step, readings };

  useEffect(() => {
    reducedRef.current = reduced;
  }, [reduced]);

  if (!flowRef.current) {
    flowRef.current = createAskFlow({
      onChange: setState,
      getContext: () => contextRef.current,
      isReduced: () => reducedRef.current,
    });
  }

  useEffect(() => () => flowRef.current?.dispose(), []);

  useEffect(() => {
    const el = logRef.current;
    if (!el || !open) return;
    el.scrollTop = el.scrollHeight;
  }, [state.lines, state.status, state.example, open]);

  useEffect(() => {
    if (!open) return;
    const id = window.setTimeout(() => inputRef.current?.focus({ preventScroll: true }), 0);
    return () => window.clearTimeout(id);
  }, [open]);

  function send(event: FormEvent) {
    event.preventDefault();
    const text = question.trim();
    if (!text || busy) return;
    setQuestion('');
    setLastQuestion(text);
    setAsked(text);
    flowRef.current?.send(text);
  }

  function retry() {
    if (!lastQuestion || busy) return;
    flowRef.current?.retry();
  }

  function onKeyDown(event: KeyboardEvent<HTMLFormElement>) {
    if (event.key === 'Escape') {
      event.stopPropagation();
      setOpen(false);
    }
  }

  const statusText =
    state.status === 'thinking'
      ? 'Наставник думает…'
      : state.status === 'streaming'
        ? 'Наставник отвечает…'
        : state.status === 'done'
          ? 'Ответ готов.'
          : state.status === 'error'
            ? 'Ошибка наставника.'
            : '';

  return (
    <div className={variant === 'bar' ? 'ask-dock ask-bar' : 'ask-dock'}>
      {open && (
        <form className="ask-panel" onSubmit={send} onKeyDown={onKeyDown} data-state={state.status} aria-label="ИИ-наставник">
          <div className="ask-head">
            <b>ИИ-наставник</b>
            <button type="button" className="ask-close" onClick={() => setOpen(false)} aria-label="Закрыть ИИ-наставника">
              ×
            </button>
          </div>
          <p className="ask-step">{step || title}</p>
          <div className="ask-log" role="log" aria-busy={busy} data-state={state.status} ref={logRef}>
            {state.lines.length === 0 && state.status === 'idle' && (
              <div className="ask-empty">
                <span className="ask-empty-icon">
                  <Icon name="spark" size={14} />
                </span>
                <p>Спроси по этому шагу. Готовое число ИИ-наставник не называет.{inClass ? ' Наставник класса видит твои последние вопросы.' : ''}</p>
              </div>
            )}
            {state.lines.map((line) => (
              <p
                key={line.id}
                className={`${line.role === 'you' ? 'ask-you' : 'ask-mentor'}${line.streaming ? ' ask-streaming' : ''}`}
              >
                {line.text}
                {line.streaming && <span className="ask-caret" aria-hidden="true" />}
              </p>
            ))}
            {state.example && <p className="ask-mentor ask-example">{ASK_EXAMPLE_ANSWER}</p>}
            {state.status === 'thinking' && (
              <div className="ask-thinking" aria-hidden="true">
                <span>Наставник думает</span>
                <span className="ask-thinking-dots">
                  <i />
                  <i />
                  <i />
                </span>
              </div>
            )}
            {showExampleButton(state) && (
              <button type="button" className="btn small" style={{ alignSelf: 'flex-start' }} onClick={() => flowRef.current?.showExample()}>
                Показать пример
              </button>
            )}
            {state.status === 'error' && state.error && (
              <div className="ask-error" role="alert">
                <span className="ask-error-icon">
                  <Icon name="info" size={16} stroke={2.6} />
                </span>
                <div className="ask-error-body">
                  <p>{state.error}</p>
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
