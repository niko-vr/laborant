import { useEffect, useState } from 'react';
import { Icon } from '../ui/Icon';
import { api, type Hint } from './api';
import { setSession, useSession } from './session';
import { TeacherDashboard } from './Teacher';
import { VideoCall } from './VideoCall';
import './class-motion.css';

/** Вкладка «Класс»: войти по коду, создать класс наставнику или открыть свой класс. */
export function ClassPanel({ hints }: { hints: Hint[] }) {
  const session = useSession();
  const [exportBusy, setExportBusy] = useState(false);
  const [wipeBusy, setWipeBusy] = useState(false);
  const [dataError, setDataError] = useState<string | null>(null);
  const [videoOpen, setVideoOpen] = useState(false);

  // После создания класса или входа экран класса открывается с начала, а не на месте кнопки из формы.
  useEffect(() => {
    document.querySelector('.home .scroll')?.scrollTo({ top: 0 });
  }, [session?.role]);

  const download = async () => {
    if (session?.role !== 'student') return;
    setExportBusy(true);
    setDataError(null);
    try {
      const data = await api.exportData(session.token);
      const blob = new Blob([JSON.stringify(data, null, 2)], { type: 'application/json' });
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = 'laborant-moi-dannye.json';
      a.click();
      URL.revokeObjectURL(url);
    } catch (e) {
      setDataError((e as Error).message);
    } finally {
      setExportBusy(false);
    }
  };

  const wipe = async () => {
    if (session?.role !== 'student') return;
    if (!window.confirm('Удалить с сервера имя, ход работы, фото тетради и подсказки? Это нельзя отменить.')) return;
    setWipeBusy(true);
    setDataError(null);
    try {
      await api.forget(session.token);
      setSession(null);
    } catch (e) {
      setDataError((e as Error).message);
    } finally {
      setWipeBusy(false);
    }
  };

  if (session?.role === 'teacher') return <TeacherDashboard code={session.code} teacherToken={session.teacherToken} />;
  if (session?.role === 'student')
    return (
      <div className="class-card class-room student-class-card">
        <div className="class-code small">{session.code}</div>
        <p>
          Имя: <b>{session.name}</b>. Наставник видит твой стол и ход работы, может прислать подсказку.
        </p>
        {hints.length > 0 && (
          <div className="hint-history">
            <h3>Подсказки наставника</h3>
            {hints.map((h) => (
              <div key={h.id} className="hint-item">
                <Icon name="spark" size={16} />
                <span>{h.text}</span>
              </div>
            ))}
          </div>
        )}
        <button className={`btn block video-open${videoOpen ? ' is-on' : ''}`} aria-pressed={videoOpen} onClick={() => setVideoOpen(true)}>
          <Icon name="video" size={22} /> {videoOpen ? 'Видеосвязь идёт' : 'Видеосвязь'}
          {videoOpen && <span className="video-live-dot" aria-hidden="true" />}
        </button>
        {videoOpen && (
          <VideoCall code={session.code} selfName={session.name} auth={{ role: 'student', token: session.token }} onClose={() => setVideoOpen(false)} />
        )}
        <div className="class-links">
          <button type="button" className="link-btn" onClick={() => void download()} disabled={exportBusy || wipeBusy}>
            {exportBusy ? 'Собираю данные…' : 'Скачать мои данные'}
          </button>
          <button type="button" className="link-btn" onClick={() => setSession(null)} disabled={wipeBusy}>
            Выйти из класса
          </button>
          <button type="button" className="link-btn danger" onClick={() => void wipe()} disabled={wipeBusy || exportBusy}>
            {wipeBusy ? 'Удаляю…' : 'Удалить мои данные'}
          </button>
        </div>
        {dataError && (
          <div className="info bad" role="alert">
            {dataError}
          </div>
        )}
      </div>
    );
  return <JoinOrCreate />;
}

function JoinOrCreate() {
  const [code, setCode] = useState('');
  const [name, setName] = useState('');
  const [consent, setConsent] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const join = async () => {
    setBusy(true);
    setError(null);
    try {
      const r = await api.join(code.trim().toUpperCase(), name.trim(), consent);
      setSession({ role: 'student', code: r.code, name: r.name, token: r.token, studentId: r.studentId });
    } catch (e) {
      setError((e as Error).message);
    } finally {
      setBusy(false);
    }
  };
  const create = async () => {
    setBusy(true);
    setError(null);
    try {
      const r = await api.create();
      setSession({ role: 'teacher', code: r.code, teacherToken: r.teacherToken });
    } catch (e) {
      setError((e as Error).message);
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="class-grid">
      <form
        className="class-card"
        onSubmit={(e) => {
          e.preventDefault();
          if (code.trim().length === 6 && name.trim() && consent) void join();
        }}
      >
        <h2>Войти в класс</h2>
        <p>Код даст наставник. Он будет видеть твой стол и сможет подсказать.</p>
        <label className="field field-code">
          <span>Код класса</span>
          <input
            value={code}
            onChange={(e) => setCode(e.target.value.toUpperCase().replace(/[^A-Z0-9]/g, '').slice(0, 6))}
            inputMode="text"
            autoCapitalize="characters"
            autoComplete="off"
            placeholder="ABC234"
            className="code-input"
            aria-label="Код класса"
          />
        </label>
        <label className="field">
          <span>Имя и фамилия</span>
          <input value={name} onChange={(e) => setName(e.target.value.slice(0, 40))} autoComplete="name" placeholder="Аня Петрова" aria-label="Имя" />
        </label>
        <label className="consent">
          <input type="checkbox" checked={consent} onChange={(e) => setConsent(e.target.checked)} aria-label="Согласие на обработку данных" />
          <span>
            Мне есть 16 лет, или мой родитель (законный представитель) разрешил мне войти в класс. Я согласен(на), что имя и ход
            работы видны наставнику, а фото тетради и данные хранятся на сервере до 48 часов и могут передаваться за
            пределы Беларуси (хостинг, видеосвязь, ИИ: запросы без фото через Cerebras в США, запросы с фото через
            посредника jarvisai.to в Китае). Я прочитал(а){' '}
            <a href="/privacy" target="_blank" rel="noopener">
              политику конфиденциальности
            </a>{' '}
            и принимаю{' '}
            <a href="/terms" target="_blank" rel="noopener">
              условия использования
            </a>
            .
          </span>
        </label>
        <button className="btn block" type="submit" disabled={busy || code.trim().length !== 6 || !name.trim() || !consent}>
          {busy ? 'Вхожу…' : 'Войти'}
        </button>
      </form>
      <div className="class-card">
        <h2>Создать класс</h2>
        <p>Появится код для учеников. Вы увидите столы всех в реальном времени: кто на каком шаге, где ошибка, и сможете прислать подсказку.</p>
        <p className="small-note">
          Данные учеников хранятся на сервере до 48 часов. До входа в класс получите согласие учеников, а для тех, кому нет
          16 лет, согласие родителей (законных представителей). См.{' '}
          <a href="/privacy" target="_blank" rel="noopener">
            политику конфиденциальности
          </a>{' '}
          и{' '}
          <a href="/terms" target="_blank" rel="noopener">
            условия
          </a>
          .
        </p>
        <button className="btn block ghost" onClick={() => void create()} disabled={busy}>
          {busy ? 'Создаю…' : 'Я наставник — создать класс'}
        </button>
      </div>
      {error && (
        <div className="info bad" role="alert">
          {error}
        </div>
      )}
    </div>
  );
}
