import { useEffect, useState, type ReactNode } from 'react';
import type { Report } from '../check/report';
import { toEmf } from '../labs/circuits/x4';
import { callText, decide } from '../ml/decide';
import { BUNDLE } from '../ml/bundle';
import { features, pageFromLoads } from '../ml/round';
import { flat, parseMath } from '../explain/math';
import { Rich } from '../explain/Player';
import { recognizeDigits } from '../check/ocr';
import { checkPage, type Item, type Notebook, type Page } from '../labs/notebook';
import type { LabModule, Reading } from '../labs/types';
import { Icon } from '../ui/Icon';
import { Steps } from '../ui/Steps';

type Phase = 'start' | 'photo' | 'reading' | 'scan' | 'result';
/** Чей разбор на экране: страница-пример из показаний или фото ученика. */
type Source = 'sample' | 'photo';

type Props = {
  lab: LabModule<any>;
  report: Report;
  readings: Reading[];
  onResult: (items: Report['items']) => void;
  onBack: () => void;
  onFinish: () => void;
  /** Ученик в классе: фото сохраняется для доклада наставника, отдельно от частого снимка стола. */
  onPage?: (image: string) => void;
};

const plain = (tex: string) => flat(parseMath(tex));

/** Описание таблицы для распознавания: ключи столбцов, подписи и единицы. */
export function specOf(lab: LabModule<any>) {
  const nb: Notebook = lab.notebook;
  return {
    title: lab.title,
    trial: nb.trial?.label,
    columns: [...nb.columns, ...(nb.derived ?? [])].map((c) => ({ key: c.key, label: plain(c.label), unit: c.unit })),
    result: nb.result ? { key: nb.result.key, label: plain(nb.result.label), unit: nb.result.unit } : undefined,
  };
}

/** Фото уменьшаем до 1600 px по длинной стороне: почерк читается, запрос остаётся лёгким. */
async function shrink(file: File): Promise<string> {
  const bmp = await createImageBitmap(file);
  const k = Math.min(1, 1600 / Math.max(bmp.width, bmp.height));
  const c = document.createElement('canvas');
  c.width = Math.round(bmp.width * k);
  c.height = Math.round(bmp.height * k);
  c.getContext('2d')!.drawImage(bmp, 0, 0, c.width, c.height);
  return c.toDataURL('image/jpeg', 0.85);
}

/** Страница тетради в рамке: на экране не выше 62vh, по клику открывается крупно. */
function PageFrame({ children, label, zoomed, onZoom }: { children: ReactNode; label?: string; zoomed: ReactNode; onZoom: (node: ReactNode) => void }) {
  return (
    <div
      className="photo-wrap zoomable"
      role="button"
      tabIndex={0}
      aria-label="Открыть страницу крупно"
      data-testid="page-frame"
      onClick={() => onZoom(zoomed)}
      onKeyDown={(e) => {
        if (e.key === 'Enter' || e.key === ' ') {
          e.preventDefault();
          onZoom(zoomed);
        }
      }}
    >
      {children}
      {label && <span className="sample-label">{label}</span>}
      <span className="zoom-hint" aria-hidden="true">
        Нажми, чтобы увеличить
      </span>
    </div>
  );
}

export function Check({ lab, report, readings, onResult, onBack, onFinish, onPage }: Props) {
  const [phase, setPhase] = useState<Phase>('start');
  const [photo, setPhoto] = useState<string | null>(null);
  const [file, setFile] = useState<File | null>(null);
  const [available, setAvailable] = useState<boolean | null>(null);
  const [source, setSource] = useState<Source>('sample');
  const [via, setVia] = useState<'local' | 'service' | null>(null);
  const [photoItems, setPhotoItems] = useState<Item[]>([]);
  const [problem, setProblem] = useState<string | null>(null);
  const [zoom, setZoom] = useState<ReactNode>(null);

  const items = source === 'photo' ? photoItems : report.items;

  useEffect(() => {
    fetch('/api/check')
      .then((r) => (r.ok ? r.json() : { available: false }))
      .then((d: { available?: boolean }) => setAvailable(!!d.available))
      .catch(() => setAvailable(false));
  }, []);

  useEffect(
    () => () => {
      if (photo) URL.revokeObjectURL(photo);
    },
    [photo],
  );

  useEffect(() => {
    if (phase === 'result') onResult(items);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [phase]);

  useEffect(() => {
    if (!zoom) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setZoom(null);
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [zoom]);

  useEffect(() => {
    if (phase !== 'scan') return;
    const t = window.setTimeout(() => setPhase('result'), 1600);
    return () => window.clearTimeout(t);
  }, [phase]);

  const applyPhoto = (page: Page) => {
    setPhotoItems(checkPage(lab.notebook, page, readings));
    setSource('photo');
    setPhase('result');
  };

  const readLocal = async () => {
    if (!file) return;
    setPhase('reading');
    setProblem(null);
    setVia('local');
    try {
      const image = await shrink(file);
      onPage?.(image);
      const nb: Notebook = lab.notebook;
      const page = await recognizeDigits(image, {
        columns: nb.columns.map((c) => ({ key: c.key, digits: c.digits })),
        derived: nb.derived?.map((d) => ({ key: d.key, digits: d.digits })),
        minRows: nb.minRows,
        result: nb.result ? { key: nb.result.key } : undefined,
      });
      if (!page.readable) {
        setProblem('Цифры не разобрались. Нужна ровная таблица с печатными числами: почерк этот способ почти не читает.');
        setPhase('photo');
        return;
      }
      applyPhoto(page);
    } catch (e) {
      setProblem(`Чтение цифр в браузере не запустилось: ${(e as Error).message}`);
      setPhase('photo');
    }
  };

  const read = async () => {
    if (!file) return;
    setPhase('reading');
    setProblem(null);
    setVia('service');
    try {
      const image = await shrink(file);
      onPage?.(image);
      const res = await fetch('/api/check', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ image, spec: specOf(lab) }) });
      const data = (await res.json().catch(() => ({}))) as Partial<Page> & { readable?: boolean; error?: string };
      if (res.status === 503) {
        setAvailable(false);
        setPhase('photo');
        return;
      }
      if (!res.ok) throw new Error(data.error ?? `ошибка ${res.status}`);
      if (!data.readable || !data.rows?.length) {
        setProblem('Не получилось прочитать таблицу. Сфотографируй страницу ровно, при хорошем свете, чтобы таблица была целиком.');
        setPhase('photo');
        return;
      }
      applyPhoto({ rows: data.rows, result: data.result ?? undefined });
    } catch (e) {
      setProblem(`Проверка не удалась: ${(e as Error).message}`);
      setPhase('photo');
    }
  };

  return (
    <div className="screen check-screen">
      <div className="bar">
        <button className="icon-btn" onClick={onBack} aria-label="Назад к столу">
          <Icon name="back" />
        </button>
        <div className="bar-title">
          <b>Проверка тетради</b>
          <span>
            № {lab.n} · {lab.short}
          </span>
        </div>
      </div>

      <div className="scroll">
        <div className="check-steps">
          <Steps current={3} />
        </div>
        {!report.ready && (
          <div className="check-hero">
            <span className="mark" style={{ margin: '0 auto', width: 56, height: 56, borderRadius: 18, color: '#fff' }}>
              <Icon name="spark" size={28} />
            </span>
            <h2>Приборы ещё ничего не показали</h2>
            <p>Сверять пока не с чем: сначала проведи опыты.</p>
            <button className="btn block" onClick={onBack}>
              Вернуться к столу
            </button>
          </div>
        )}

        {report.ready && phase === 'start' && (
          <div className="check-hero">
            <span className="mark" style={{ margin: '0 auto', width: 56, height: 56, borderRadius: 18, color: '#fff' }}>
              <Icon name="camera" size={28} />
            </span>
            <h2>Сфотографируй страницу тетради</h2>
            <p>Сверю числа в таблице с тем, что показывали приборы, и проверю расчёт. Печатные цифры читаются в браузере.</p>
            <label className="btn block" style={{ marginBottom: 12 }}>
              <Icon name="camera" size={20} /> Сфотографировать
              <input
                type="file"
                accept="image/*"
                capture="environment"
                className="visually-hidden"
                data-testid="photo-input"
                onChange={(e) => {
                  const f = e.target.files?.[0];
                  if (!f) return;
                  setFile(f);
                  setPhoto(URL.createObjectURL(f));
                  setPhase('photo');
                }}
              />
            </label>
            <button className="btn block ghost" onClick={() => setPhase('scan')}>
              Посмотреть на примере
            </button>
          </div>
        )}

        {(phase === 'photo' || phase === 'reading') && photo && (
          <>
            <PageFrame zoomed={<img src={photo} alt="Твоя фотография страницы" />} onZoom={setZoom}>
              <img src={photo} alt="Твоя фотография страницы" />
              {phase === 'reading' && <div className="scan" />}
            </PageFrame>
            {phase === 'reading' && (
              <div className="info">
                {via === 'local'
                  ? onPage
                    ? 'Читаю цифры в браузере. Фото сохранится в докладе наставника.'
                    : 'Читаю цифры в браузере. Фото для этого не отправляется.'
                  : 'Читаю таблицу…'}
              </div>
            )}
            {phase === 'photo' && problem && <div className="info bad">{problem}</div>}
            {phase === 'photo' && available === false && !onPage && (
              <div className="info">Сервис почерка не подключён. Печатные цифры читаются в браузере, фото для этого не уходит. Почерк этот способ почти не читает.</div>
            )}
            {phase === 'photo' && available === false && onPage && (
              <div className="info">Сервис почерка не подключён. Печатные цифры читаются в браузере. Фото можно сохранить в доклад наставника.</div>
            )}
            {phase === 'photo' && available && onPage && <div className="info">Показания приборов и это фото уйдут в доклад по классу.</div>}
            {phase === 'photo' && (
              <div className="next-step check-next">
                <div className="next-step-row">
                  <span className="next-step-icon">
                    <Icon name="spark" size={20} />
                  </span>
                  <div className="next-step-text">
                    <p>Нажми «Прочитать цифры здесь» — печатные числа таблицы сверятся с приборами прямо в браузере.</p>
                  </div>
                </div>
              </div>
            )}
            {phase === 'photo' && (
              <div style={{ padding: '14px 20px 0', display: 'grid', gap: 12 }}>
                <button className="btn block" onClick={() => void readLocal()}>
                  Прочитать цифры здесь
                </button>
                {available && (
                  <button className="btn block ghost" onClick={() => void read()}>
                    Почерк через сервис
                  </button>
                )}
                <button className="btn block ghost" onClick={() => setPhase('scan')}>
                  Показать разбор на примере
                </button>
              </div>
            )}
          </>
        )}

        {(phase === 'scan' || (phase === 'result' && source === 'sample')) && (
          <PageFrame label="Пример страницы" zoomed={report.page} onZoom={setZoom}>
            {report.page}
            {phase === 'scan' && <div className="scan" />}
          </PageFrame>
        )}
        {phase === 'scan' && <div className="info">Сверяю…</div>}

        {phase === 'result' && source === 'photo' && photo && (
          <PageFrame label="Твоя страница" zoomed={<img src={photo} alt="Твоя страница" />} onZoom={setZoom}>
            <img src={photo} alt="Твоя страница" />
          </PageFrame>
        )}

        {phase === 'result' && lab.id === 'x-4' && items.some((i) => !i.ok) && (() => {
          const emf = toEmf(readings);
          const honest = pageFromLoads(emf.e, emf.loads);
          if (!honest) return null;
          const call = decide(BUNDLE, features(honest));
          const meters = readings.filter((r) => r.key === 'meter');
          const where = meters.length === 0 ? 'место вольтметра ещё не записано' : meters.every((r) => r.value >= 0.5) ? 'вольтметр на источнике' : 'вольтметр не на источнике';
          return (
            <div className="measured">
              <b>Сеть по честной странице:</b> {callText(call)}. Стол записал: {where}.
            </div>
          );
        })()}

        {phase === 'result' && (
          <>
            <div className="measured">
              <b>Что показывали приборы у тебя:</b> <Rich text={report.measured} />
            </div>
            <div className="results">
              {items.map((r, i) => (
                <div key={r.label + i} className={`result${r.ok ? '' : ' bad'}`} style={{ animationDelay: `${i * 90}ms` }}>
                  <span className={r.ok ? 'mark-ok' : 'mark-bad'}>
                    <Icon name={r.ok ? 'check' : 'cross'} size={18} stroke={3} />
                  </span>
                  <div>
                    <b>
                      <Rich text={r.label} />
                    </b>
                    <span>
                      <Rich text={r.text} />
                    </span>
                  </div>
                </div>
              ))}
            </div>
            <div className="info">{source === 'photo' ? (via === 'local' ? 'Цифры прочитаны в браузере, показания приборов — твои.' : 'Числа прочитаны с твоей фотографии, показания приборов — твои.') : 'Страница — пример, показания приборов — твои.'}</div>
            <div className="next-step check-next">
              <div className="next-step-row">
                <span className="next-step-icon">
                  <Icon name="check" size={20} />
                </span>
                <div className="next-step-text">
                  <p>Проверь строки сверки. Если всё понятно — нажми «Завершить работу».</p>
                </div>
              </div>
            </div>
            <div style={{ padding: '16px 20px 0', display: 'grid', gap: 12 }}>
              <button className="btn block ok" onClick={onFinish}>
                Завершить работу
              </button>
              <button className="btn block ghost" onClick={onBack}>
                Вернуться к столу
              </button>
            </div>
          </>
        )}
      </div>
      {zoom && (
        <div className="page-zoom" role="dialog" aria-modal="true" aria-label="Страница тетради крупно" data-testid="page-zoom" onClick={() => setZoom(null)}>
          <div className="page-zoom-sheet">{zoom}</div>
          <button className="btn small page-zoom-close" onClick={() => setZoom(null)}>
            Закрыть
          </button>
        </div>
      )}
    </div>
  );
}
