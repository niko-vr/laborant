import { useState } from 'react';
import sampleRaw from './sample.json?raw';
import { readVideoScene, type VideoScene } from '../explain/videoScene';
import { VideoScenePlayer } from '../explain/VideoScenePlayer';

function savedScene(): VideoScene | null {
  try {
    return readVideoScene(JSON.parse(sampleRaw));
  } catch {
    return null;
  }
}

function plainFailure(status: number, error?: string) {
  if (status === 503 || error === 'not_configured') return 'наставник не подключён на этом адресе';
  if (error && /429/.test(error)) return 'модель сейчас перегружена (ответ 429)';
  if (error) return error;
  return `сервер ответил ${status}`;
}

/** Кнопка «Видео-объяснение»: берёт JSON у наставника, при ошибке показывает текст и сохранённый пример. */
export function ExplainVideo({
  place,
  title,
  step,
  readings,
  question,
}: {
  place: 'lesson' | 'bench';
  title: string;
  step: string;
  readings: string;
  question: string;
}) {
  const [scene, setScene] = useState<VideoScene | null>(null);
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState('');

  const showSample = () => {
    const sample = savedScene();
    setMessage(sample ? '' : 'Сохранённый пример не читается.');
    if (sample) setScene(sample);
  };

  async function load() {
    const q = question.trim();
    if (!q || busy) return;
    setBusy(true);
    setMessage('');
    try {
      const res = await fetch('/api/explain-video', {
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify({ place, title, step, readings, question: q }),
      });
      let data: unknown = null;
      try {
        data = await res.json();
      } catch {
        data = null;
      }
      if (!res.ok) {
        const error = (data as { error?: unknown } | null)?.error;
        setScene(null);
        setMessage(
          `Видео сейчас не получилось: ${plainFailure(res.status, typeof error === 'string' ? error : undefined)}. Можно посмотреть сохранённый пример.`,
        );
        return;
      }
      const validated = readVideoScene(data);
      if (!validated) {
        setScene(null);
        setMessage('Наставник прислал непонятное видео. Можно посмотреть сохранённый пример.');
        return;
      }
      setScene(validated);
    } catch {
      setScene(null);
      setMessage('Нет связи с наставником. Можно посмотреть сохранённый пример.');
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="mentor-video" data-testid="mentor-video">
      <div className="mv-actions">
        <button
          type="button"
          className="mv-btn"
          onClick={() => void load()}
          disabled={busy || !question.trim()}
          title={question.trim() ? undefined : 'Сначала задай вопрос'}
        >
          {busy ? 'Собираю…' : 'Видео-объяснение'}
        </button>
        <button type="button" className="mv-btn ghost" onClick={showSample}>
          Пример
        </button>
      </div>
      {message && (
        <div className="mv-msg" role="status">
          <p>{message}</p>
          {!scene && (
            <button type="button" className="mv-btn ghost" onClick={showSample}>
              Показать пример
            </button>
          )}
        </div>
      )}
      {scene && (
        <div className="mv-panel">
          <button type="button" className="mv-close" onClick={() => setScene(null)} aria-label="Закрыть видео">
            ×
          </button>
          <VideoScenePlayer scene={scene} key={scene.title} />
        </div>
      )}
    </div>
  );
}
