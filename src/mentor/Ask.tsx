import { useState, type FormEvent } from 'react';
import { Icon } from '../ui/Icon';
import { useSession } from '../class/session';
import { ExplainVideo } from '../mentor-video/ExplainVideo';
import { recordAsk } from './asks';

type Line = { role: 'you' | 'mentor'; text: string };

const OFF = 'ИИ-наставник не подключён на этом адресе. Шаг на экране можно разобрать и без него.';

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
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [asked, setAsked] = useState('');
  const inClass = useSession()?.role === 'student';

  async function send(event: FormEvent) {
    event.preventDefault();
    const text = question.trim();
    if (!text || busy) return;
    setQuestion('');
    setError('');
    setAsked(text);
    setLines((list) => [...list, { role: 'you', text }]);
    setBusy(true);
    try {
      const res = await fetch('/api/ask', {
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify({ place, title, step, readings, question: text }),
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
      recordAsk(text);
    } catch {
      setError('Нет связи с наставником.');
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className={variant === 'bar' ? 'ask-dock ask-bar' : 'ask-dock'}>
      {open && (
        <form className="ask-panel" onSubmit={send}>
          <div className="ask-head">
            <b>ИИ-наставник</b>
            <button type="button" className="ask-close" onClick={() => setOpen(false)} aria-label="Закрыть ИИ-наставника">
              ×
            </button>
          </div>
          <p className="ask-step">{step || title}</p>
          <div className="ask-log" role="log">
            {lines.length === 0 && <p className="muted">Спроси по этому шагу. Готовое число ИИ-наставник не называет.{inClass ? ' Наставник класса видит твои последние вопросы.' : ''}</p>}
            {lines.map((line, i) => (
              <p key={i} className={line.role === 'you' ? 'ask-you' : 'ask-mentor'}>
                {line.text}
              </p>
            ))}
          </div>
          <ExplainVideo place={place} title={title} step={step} readings={readings} question={asked} />
          {error && <p className="ask-error">{error}</p>}
          <div className="ask-row">
            <input
              className="ask-input"
              value={question}
              onChange={(e) => setQuestion(e.target.value)}
              placeholder="Что непонятно?"
              aria-label="Вопрос ИИ-наставнику"
              maxLength={400}
            />
            <button className="btn small" type="submit" disabled={busy || !question.trim()}>
              {busy ? '…' : 'Спросить'}
            </button>
          </div>
        </form>
      )}
      {!open && (
        <button type="button" className="ask-open" onClick={() => setOpen(true)} aria-label="Открыть ИИ-наставника" data-testid="mentor-open">
          <Icon name="spark" size={18} />
          ИИ-наставник
        </button>
      )}
    </div>
  );
}
