import { useEffect, useRef, type ReactNode } from 'react';
import { createPortal } from 'react-dom';
import { Icon } from '../ui/Icon';
import './class-motion.css';

export type VideoCallState = 'connecting' | 'joined' | 'failed';
export type VideoRole = 'teacher' | 'student';

type Props = {
  code: string;
  state: VideoCallState;
  role?: VideoRole;
  /** Подробность отказа. Следующий шаг панель пишет сама. */
  message?: string | null;
  onRetry?: () => void;
  onClose: () => void;
  /** Содержимое звонка монтируется в слот .video-mount[data-video-mount]. */
  children?: ReactNode;
};

const TITLE: Record<VideoCallState, string> = {
  connecting: 'Подключаемся к видеосвязи…',
  joined: 'Видеосвязь идёт',
  failed: 'Не удалось подключиться',
};

const NEXT_STEP = {
  retry: 'Проверьте доступ к камере и микрофону в браузере и нажмите «Попробовать снова».',
  reopen: 'Проверьте доступ к камере и микрофону в браузере и откройте видеосвязь снова.',
};

/**
 * Оболочка видеосвязи класса: три честных состояния и слот для звонка.
 * Сам звонок подключается отдельно и получает состояние снаружи.
 */
export function VideoPanel({ code, state, role = 'teacher', message = null, onRetry, onClose, children }: Props) {
  const closeRef = useRef<HTMLButtonElement>(null);

  useEffect(() => {
    closeRef.current?.focus();
    const onKey = (event: KeyboardEvent) => {
      if (event.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [onClose]);

  const text =
    state === 'connecting'
      ? 'Открываем камеру и микрофон. Разрешите доступ, если браузер спросит.'
      : state === 'joined'
        ? role === 'teacher'
          ? 'Вы в классе. Ученики видят и слышат вас.'
          : 'Ты в классе. Наставник видит и слышит тебя.'
        : message?.trim() || 'Соединение с классом не установилось.';
  const mark = state === 'failed' ? 'info' : state === 'joined' ? 'check' : 'camera';
  const host = document.querySelector('.app') ?? document.body;

  return createPortal(
    <div
      className="video-backdrop"
      role="presentation"
      onMouseDown={(event) => {
        if (event.target === event.currentTarget) onClose();
      }}
    >
      <section
        className={`video-panel is-${state}`}
        role="dialog"
        aria-modal="true"
        aria-labelledby="video-panel-title"
        data-video-state={state}
      >
        <header className="video-head">
          <div>
            <h2 id="video-panel-title">Код {code}</h2>
          </div>
          <button
            ref={closeRef}
            className="icon-btn video-close"
            type="button"
            onClick={onClose}
            aria-label="Закрыть видеосвязь"
          >
            <Icon name="cross" size={22} />
          </button>
        </header>
        <div className="video-state" role={state === 'failed' ? 'alert' : 'status'} key={state}>
          <span className="video-state-mark" aria-hidden="true">
            <Icon name={mark} size={22} />
          </span>
          <div>
            <h3>{TITLE[state]}</h3>
            <p>{text}</p>
            {state === 'failed' && <p className="video-next">{onRetry ? NEXT_STEP.retry : NEXT_STEP.reopen}</p>}
          </div>
        </div>
        <div className="video-mount" data-video-mount aria-hidden={state !== 'joined'}>
          {children}
        </div>
        {state === 'failed' && (
          <div className="video-actions">
            {onRetry && (
              <button className="btn block" type="button" onClick={onRetry}>
                Попробовать снова
              </button>
            )}
            <button className="btn block ghost" type="button" onClick={onClose}>
              Закрыть
            </button>
          </div>
        )}
        {state === 'connecting' && (
          <p className="video-note">Если браузер не спросил доступ, его можно включить в настройках сайта.</p>
        )}
      </section>
    </div>,
    host,
  );
}
