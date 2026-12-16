import { Component, type ReactNode } from 'react';

/** Понятный экран вместо белой страницы, когда экран или чанк не сохранён без сети. */
export function OfflineScreen({ onRetry, onHome }: { onRetry?: () => void; onHome?: () => void }) {
  return (
    <div className="offline-screen" role="alert" data-testid="offline-screen">
      <div className="offline-card">
        <span className="offline-mark" aria-hidden="true">
          <svg width="30" height="30" viewBox="0 0 24 24" fill="#fff">
            <path d="M13 3L5 13.5h6L10 21l8-10.5h-6z" />
          </svg>
        </span>
        <h1>Нет соединения</h1>
        <p>Эта страница ещё не сохранена для работы без интернета.</p>
        <p>Вернись на главный экран или подключись к сети и попробуй снова.</p>
        <div className="offline-actions">
          {onRetry ? (
            <button type="button" className="btn block" onClick={onRetry}>
              Повторить
            </button>
          ) : (
            <a className="btn block" href="/">
              Повторить
            </a>
          )}
          {onHome ? (
            <button type="button" className="btn block ghost" onClick={onHome}>
              На главный экран
            </button>
          ) : (
            <a className="btn block ghost" href="/">
              На главный экран
            </a>
          )}
        </div>
      </div>
    </div>
  );
}

type BoundaryProps = {
  children: ReactNode;
  /** Когда экран меняется, старую ошибку забываем. */
  resetKey?: string;
  onHome?: () => void;
};

type BoundaryState = { error: Error | null };

/** Ловит сбой загрузки ленивого экрана (например, чанка нет в офлайн-кэше). */
export class OfflineBoundary extends Component<BoundaryProps, BoundaryState> {
  state: BoundaryState = { error: null };

  static getDerivedStateFromError(error: unknown): BoundaryState {
    return { error: error instanceof Error ? error : new Error(String(error)) };
  }

  componentDidUpdate(prev: BoundaryProps) {
    if (prev.resetKey !== this.props.resetKey && this.state.error) this.setState({ error: null });
  }

  render() {
    if (this.state.error) {
      return <OfflineScreen onRetry={() => window.location.reload()} onHome={this.props.onHome} />;
    }
    return this.props.children;
  }
}
