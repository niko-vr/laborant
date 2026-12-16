import { useCallback, useEffect, useRef, useState } from 'react';
import { classAsks } from '../mentor/asks';
import { labById } from '../labs/registry';
import type { Reading } from '../labs/types';
import { Icon } from '../ui/Icon';
import { api, type ClassBrief, type Snapshot, type StudentRow, type Summary } from './api';
import { setSession } from './session';
import { VideoCall } from './VideoCall';
import './class-motion.css';

const STAGE: Record<Summary['stage'], string> = {
  home: 'выбирает работу',
  explain: 'смотрит урок',
  intro: 'читает задание',
  work: 'за столом',
  check: 'проверяет тетрадь',
};

const online = (s: StudentRow) => s.seenAgo < 8;

/** Опрос раз в interval мс, пока компонент на экране и вкладка видима. */
function usePoll(fn: () => Promise<void>, interval: number) {
  const ref = useRef(fn);
  ref.current = fn;
  useEffect(() => {
    let stop = false;
    let t = 0;
    const tick = async () => {
      if (stop) return;
      if (document.visibilityState === 'visible') await ref.current().catch(() => undefined);
      t = window.setTimeout(tick, interval);
    };
    void tick();
    return () => {
      stop = true;
      window.clearTimeout(t);
    };
  }, [interval]);
}

export function TeacherDashboard({ code, teacherToken }: { code: string; teacherToken: string }) {
  const [students, setStudents] = useState<StudentRow[]>([]);
  const [error, setError] = useState<string | null>(null);
  const [open, setOpen] = useState<string | null>(null);
  const [brief, setBrief] = useState<ClassBrief | null>(null);
  const [briefing, setBriefing] = useState(false);
  const [briefError, setBriefError] = useState<string | null>(null);
  const [deleting, setDeleting] = useState(false);
  const [deleteError, setDeleteError] = useState<string | null>(null);
  const [videoOpen, setVideoOpen] = useState(false);
  const listReady = useRef(false);
  const prevOnline = useRef<Set<string> | null>(null);
  const [justJoined, setJustJoined] = useState<ReadonlySet<string>>(() => new Set());
  const joinTimers = useRef<number[]>([]);

  const ask = async () => {
    setBriefing(true);
    setBriefError(null);
    setBrief(null);
    try {
      setBrief(await api.report(code, teacherToken));
    } catch (e) {
      setBriefError((e as Error).message);
    } finally {
      setBriefing(false);
    }
  };

  usePoll(
    useCallback(async () => {
      try {
        const r = await api.list(code, teacherToken);
        listReady.current = true;
        setStudents(r.students);
        setError(null);
      } catch (e) {
        setError((e as Error).message);
        if ((e as { status?: number }).status === 401) setSession(null);
      }
    }, [code, teacherToken]),
    1500,
  );

  const removeClass = async () => {
    if (!window.confirm('Удалить класс и все данные учеников с сервера? Это нельзя отменить.')) return;
    setDeleting(true);
    setDeleteError(null);
    try {
      await api.deleteClass(code, teacherToken);
      setSession(null);
    } catch (e) {
      setDeleteError((e as Error).message);
      setDeleting(false);
    }
  };

  useEffect(() => {
    if (!listReady.current) return;
    const current = new Set(students.filter(online).map((s) => s.id));
    const previous = prevOnline.current;
    prevOnline.current = current;
    if (!previous) return;
    const joined = [...current].filter((id) => !previous.has(id));
    if (joined.length === 0) return;
    setJustJoined((old) => new Set([...old, ...joined]));
    for (const id of joined) {
      const timer = window.setTimeout(() => {
        setJustJoined((old) => {
          if (!old.has(id)) return old;
          const next = new Set(old);
          next.delete(id);
          return next;
        });
      }, 2800);
      joinTimers.current.push(timer);
    }
  }, [students]);

  useEffect(
    () => () => {
      joinTimers.current.forEach((timer) => window.clearTimeout(timer));
    },
    [],
  );

  const on = students.filter(online);
  const atBench = students.filter((s) => s.summary?.stage === 'work').length;
  const faults = students.filter((s) => s.summary?.fault || (s.summary?.check && s.summary.check.bad.length)).length;
  const selected = students.find((s) => s.id === open);
  const asked = classAsks(students);

  return (
    <div className="teacher">
      <div className="teacher-head">
        <div>
          <div className="eyebrow">Код класса</div>
          <div className="class-code" aria-label={`Код класса ${code.split('').join(' ')}`}>
            {code}
          </div>
        </div>
        <p className="teacher-stats">
          <span>
            <b>{on.length}</b> в сети
          </span>
          <span>
            <b>{atBench}</b> за столом
          </span>
          <span className={faults ? 'bad' : ''}>
            <b>{faults}</b> с ошибкой
          </span>
        </p>
        <div className="teacher-actions">
          <button className={`btn small video-open${videoOpen ? ' is-on' : ''}`} type="button" aria-pressed={videoOpen} onClick={() => setVideoOpen(true)}>
            <Icon name="video" size={18} /> {videoOpen ? 'Видеосвязь идёт' : 'Видеосвязь'}
            {videoOpen && <span className="video-live-dot" aria-hidden="true" />}
          </button>
          <button className="btn small ghost" type="button" onClick={() => void ask()} disabled={briefing}>
            {briefing ? 'Смотрю столы…' : 'Доклад по классу'}
          </button>
        </div>
        <div className="teacher-end">
          <button type="button" className="link-btn" onClick={() => setSession(null)} disabled={deleting}>
            Закрыть класс
          </button>
          <button type="button" className="link-btn danger" onClick={() => void removeClass()} disabled={deleting}>
            {deleting ? 'Удаляю…' : 'Удалить класс'}
          </button>
        </div>
      </div>
      {(brief || briefError || briefing) && (
        <section className="class-brief" aria-live="polite">
          <h3>Доклад</h3>
          {briefing && !brief && <p>Смотрю, кто где застрял.</p>}
          {briefError && <p className="bad-text">{briefError}</p>}
          {brief && (
            <>
              <p className="brief-lead">{brief.lead}</p>
              {brief.look.length > 0 && (
                <ul>
                  {brief.look.map((row) => {
                    const who = students.find((s) => s.name === row.name);
                    return (
                      <li key={row.name}>
                        {who ? (
                          <button type="button" onClick={() => setOpen(who.id)}>
                            {row.name}
                          </button>
                        ) : (
                          <b>{row.name}</b>
                        )}
                        <span>{row.why}</span>
                      </li>
                    );
                  })}
                </ul>
              )}
              {brief.rest && <p className="muted">{brief.rest}</p>}
              {brief.sent && (
                <p className="brief-note">
                  В модель ушли показания приборов ({brief.readings}) и фото тетрадей ({brief.photos}).
                </p>
              )}
            </>
          )}
        </section>
      )}
      {asked.length > 0 && (
        <section className="class-brief class-asks" aria-live="polite">
          <h3>Вопросы наставнику</h3>
          <ul>
            {asked.map((row) => {
              const who = students.find((s) => s.name === row.name);
              return (
                <li key={row.name}>
                  {who ? (
                    <button type="button" onClick={() => setOpen(who.id)}>
                      {row.name}
                    </button>
                  ) : (
                    <b>{row.name}</b>
                  )}
                  <span>{row.asks.join(' · ')}</span>
                </li>
              );
            })}
          </ul>
        </section>
      )}
      {(error || deleteError) && <div className="info bad">{error || deleteError}</div>}
      {students.length === 0 && <div className="info">Пока никто не вошёл. Ученики открывают вкладку «Класс» и вводят код.</div>}
      <div className="student-grid">
        {students.map((s) => (
          <StudentCard
            key={s.id}
            s={s}
            active={s.id === open}
            justJoined={justJoined.has(s.id) && online(s)}
            onOpen={() => setOpen(s.id)}
          />
        ))}
      </div>
      {selected && <StudentDetail code={code} teacherToken={teacherToken} student={selected} onClose={() => setOpen(null)} />}
      {videoOpen && (
        <VideoCall code={code} selfName="Наставник" auth={{ role: 'teacher', code, teacherToken }} onClose={() => setVideoOpen(false)} />
      )}
    </div>
  );
}

function StudentCard({
  s,
  active,
  justJoined,
  onOpen,
}: {
  s: StudentRow;
  active: boolean;
  justJoined: boolean;
  onOpen: () => void;
}) {
  const sum = s.summary;
  const bad = sum?.fault ?? (sum?.check && sum.check.bad.length ? `В тетради ошибок: ${sum.check.bad.length}` : null);
  return (
    <button
      className={`student-card${active ? ' active' : ''}${bad ? ' bad' : ''}${justJoined ? ' is-joined' : ''}`}
      onClick={onOpen}
      data-student={s.name}
    >
      <div className="student-top">
        <span className={`dot${online(s) ? ' on' : ''}`} aria-label={online(s) ? 'в сети' : 'не в сети'} />
        <b>{s.name}</b>
        {justJoined && (
          <span className="student-joined" role="status">
            подключился
          </span>
        )}
        {sum && sum.done > 0 && (
          <span className="done-tag">
            <Icon name="check" size={14} /> {sum.done}
          </span>
        )}
      </div>
      <div className="student-lab">{sum?.lab ?? 'ещё не начал'}</div>
      {sum && <div className="student-stage">{STAGE[sum.stage]}</div>}
      {sum && sum.labId && (
        <div className="progress" aria-label={`Опытов ${sum.trials} из ${sum.minRows}`}>
          <span style={{ transform: `scaleX(${Math.min(1, sum.trials / Math.max(1, sum.minRows))})` }} />
        </div>
      )}
      {bad ? <div className="student-bad">{bad}</div> : sum?.coach ? <div className="student-coach">{sum.coach}</div> : null}
    </button>
  );
}

const QUICK = ['Рассмотри шкалу через лупу — коснись прибора.', 'Сделай ещё один опыт с другим значением.', 'Проверь расчёт по своим же числам.', 'Перечитай ход работы — шаг 2.'];

function StudentDetail({ code, teacherToken, student, onClose }: { code: string; teacherToken: string; student: StudentRow; onClose: () => void }) {
  const [snap, setSnap] = useState<Snapshot | null>(null);
  const [text, setText] = useState('');
  const [sent, setSent] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [drafting, setDrafting] = useState(false);

  const draft = async () => {
    setDrafting(true);
    setError(null);
    try {
      const r = await api.draft(code, teacherToken, student.id);
      setText(r.text);
    } catch (e) {
      setError((e as Error).message);
    } finally {
      setDrafting(false);
    }
  };

  usePoll(
    useCallback(async () => {
      const r = await api.bench(code, teacherToken, student.id);
      setSnap(r.snapshot);
    }, [code, teacherToken, student.id]),
    1500,
  );

  const send = async (t: string) => {
    setError(null);
    try {
      await api.hint(code, teacherToken, student.id, t);
      setSent(t);
      setText('');
    } catch (e) {
      setError((e as Error).message);
    }
  };

  const lab = snap?.bench ? labById(snap.bench.labId) : undefined;
  const B = lab?.Bench;
  const sum = snap?.summary ?? student.summary;

  return (
    <div className="teacher-detail" role="dialog" aria-label={`Стол ученика ${student.name}`}>
      <div className="bar">
        <button className="icon-btn" onClick={onClose} aria-label="Закрыть">
          <Icon name="back" />
        </button>
        <div className="bar-title">
          <b>{student.name}</b>
          <span>{sum?.lab ?? 'ещё не начал'}</span>
        </div>
      </div>
      <div className="teacher-detail-body">
        <div className="teacher-bench">
          {B && snap?.bench ? (
            <div className="work-body" data-lab={lab.id}>
              <B state={snap.bench.state} setState={() => undefined} log={() => undefined} readings={snap.bench.readings as Reading[]} readOnly />
            </div>
          ) : (
            <div className="info">Стол появится, когда ученик откроет лабораторную.</div>
          )}
        </div>
        <div className="teacher-side">
          {sum && (
            <div className="card-block">
              <h3>Сейчас</h3>
              <p>
                {STAGE[sum.stage]}
                {sum.labId ? ` · опытов ${sum.trials} из ${sum.minRows}` : ''}
              </p>
              {sum.fault && <p className="bad-text">Ошибка на столе: {sum.fault}</p>}
              {sum.coach && !sum.fault && <p className="muted">Следующий шаг: {sum.coach}</p>}
              {sum.check && (
                <p className={sum.check.bad.length ? 'bad-text' : 'ok-text'}>
                  Тетрадь: верно {sum.check.ok}
                  {sum.check.bad.length ? `, ошибки — ${sum.check.bad.join('; ')}` : ''}
                </p>
              )}
            </div>
          )}
          <form
            className="card-block hint-form"
            onSubmit={(e) => {
              e.preventDefault();
              if (text.trim()) void send(text.trim());
            }}
          >
            <h3>Подсказка</h3>
            <button className="btn small ghost" type="button" onClick={() => void draft()} disabled={drafting}>
              {drafting ? 'Модель пишет…' : 'Модель напишет по приборам и фото'}
            </button>
            {error && <p className="bad-text">{error}</p>}
            <div className="chip-row wrap">
              {QUICK.map((q) => (
                <button type="button" key={q} onClick={() => setText(q)}>
                  {q}
                </button>
              ))}
            </div>
            <textarea value={text} onChange={(e) => setText(e.target.value.slice(0, 280))} rows={3} placeholder="Например: удлинение — это разность двух отсчётов" aria-label="Текст подсказки" />
            <button className="btn block" type="submit" disabled={!text.trim()}>
              Отправить подсказку
            </button>
            {sent && <p className="ok-text">Отправлено: «{sent}»</p>}
          </form>
        </div>
      </div>
    </div>
  );
}
