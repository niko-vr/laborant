import { useEffect, useState } from 'react';
import { useLive } from '../class/live';
import { solve, voltmeterOnSource } from '../circuit/solver';
import { LABS_READY } from '../data/configs';
import { shownTitle } from '../data/labs';
import { lessonFor } from '../data/lessons';
import { Rich } from '../explain/Player';
import { byId } from '../explain/registry';
import { MentorCharacter } from '../mentor/MentorCharacter';
import type { LabModule, Reading } from '../labs/types';
import type { CircuitState } from '../labs/circuits/circuitLab';
import { Icon } from '../ui/Icon';
import { Sheet } from '../ui/Sheet';
import { Steps } from '../ui/Steps';
import { TaskContent } from './Intro';

type Props = {
  lab: LabModule<any>;
  state: unknown;
  setState: (fn: (s: any) => any) => void;
  log: (r: Reading) => void;
  readings: Reading[];
  onBack: () => void;
  onDone: () => void;
  onExplain: (id: string) => void;
  back: boolean;
};

function readingsLine(list: Reading[]) {
  return list
    .slice(-8)
    .map((r) => `${r.key}${r.trial ? ` ${r.trial}` : ''}=${r.value}`)
    .join('; ');
}

const PART_RU: Record<string, string> = {
  source: 'источник',
  key: 'ключ',
  ammeter: 'амперметр',
  voltmeter: 'вольтметр',
  rheostat: 'реостат',
};

const X4_KIT = ['source', 'key', 'ammeter', 'voltmeter', 'rheostat'] as const;

/** Подсказка «что делать сейчас» для любого стола; для главной работы X № 4 — по шагам опыта. */
export function nextHint(
  lab: LabModule<any>,
  state: unknown,
  readings: Reading[],
  live: { coach: string | null; fault: string | null },
): { text: string; ready: boolean } {
  if (live.fault) {
    return { text: `Ошибка: ${live.fault}. Исправь соединение — и можно продолжать.`, ready: false };
  }
  if (lab.id === 'x-4') {
    const s = (state ?? { parts: [], wires: [] }) as CircuitState;
    const parts = s.parts ?? [];
    const wires = s.wires ?? [];
    const missing = X4_KIT.filter((id) => !parts.some((p) => p.id === id));
    if (missing.length > 0) {
      return {
        text:
          parts.length === 0
            ? 'Возьми приборы из комплекта внизу: нажми на прибор или перетащи его на стол.'
            : `Поставь на стол: ${missing.map((id) => PART_RU[id]).join(', ')}.`,
        ready: false,
      };
    }
    const cfg = LABS_READY['x-4'];
    const sol = solve(parts, wires, cfg.circuit);
    const key = parts.find((p) => p.id === 'key');
    const hasE = readings.some((r) => r.key === 'E');
    const trials = new Set(readings.filter((r) => r.key === 'I' && r.trial).map((r) => r.trial)).size;

    if (!voltmeterOnSource(sol)) {
      return {
        text: 'Подключи вольтметр к клеммам источника: «+» вольтметра к «+» источника, «−» к «−». Коснись одной клеммы, затем другой.',
        ready: false,
      };
    }
    if (!hasE) {
      if (key && !key.closed) {
        return {
          text:
            Math.abs(sol.ammeter ?? 0) < 0.005
              ? 'Вольтметр показывает ЭДС. Подожди секунду — показание запишется в журнал само.'
              : 'Разомкни ключ — при разомкнутой цепи вольтметр покажет ЭДС.',
          ready: false,
        };
      }
      return { text: 'Разомкни ключ (коснись его на столе) — при разомкнутой цепи вольтметр покажет ЭДС.', ready: false };
    }
    if (key && !key.closed) {
      return { text: 'ЭДС записана. Замкни ключ — коснись его на столе.', ready: false };
    }
    if (trials === 0) {
      if (Math.abs(sol.ammeter ?? 0) <= 0.01) {
        return {
          text: 'Соедини последовательную цепь: источник → ключ → амперметр → реостат → источник. Вольтметр остаётся на источнике.',
          ready: false,
        };
      }
      return { text: 'Стрелки движутся. Показания I и U запишутся в журнал через секунду.', ready: false };
    }
    if (trials < lab.notebook.minRows) {
      return {
        text: `Первая строка готова. Сдвинь ползунок реостата и повтори опыт — нужна ещё одна строка (${trials} из ${lab.notebook.minRows}).`,
        ready: false,
      };
    }
    return { text: 'Данных достаточно. Нажми «Проверить тетрадь» — сверю таблицу с приборами.', ready: true };
  }

  if (live.coach) return { text: live.coach, ready: false };
  const trials = new Set(readings.filter((r) => r.trial).map((r) => r.trial)).size || (readings.length > 0 ? 1 : 0);
  if (readings.length > 0 && trials >= lab.notebook.minRows) {
    return { text: 'Данных достаточно. Нажми «Проверить тетрадь» — сверю таблицу с приборами.', ready: true };
  }
  return { text: lab.steps[0] || lab.short, ready: false };
}

export function Work({ lab, state, setState, log, readings, onBack, onDone, onExplain, back }: Props) {
  const [task, setTask] = useState(false);
  const [mentorOn, setMentorOn] = useState(false);
  const live = useLive();
  const B = lab.Bench;
  const hint = nextHint(lab, state, readings, live);
  const step = [live.coach, live.fault].filter(Boolean).join('. ') || hint.text;
  const lessonId = lessonFor(lab.id);
  const lesson = lessonId ? byId(lessonId) : undefined;

  useEffect(() => {
    let alive = true;
    fetch('/api/ask')
      .then((r) => (r.ok ? r.json() : null))
      .then((d: { available?: boolean } | null) => {
        if (alive) setMentorOn(!!d?.available);
      })
      .catch(() => undefined);
    return () => {
      alive = false;
    };
  }, []);

  // Ошибку решателя теперь озвучивает Лаборант; без ключа оставляем старую подсказку.
  const hintText = live.fault && mentorOn ? 'Ошибка в цепи. Лаборант задал вопрос в углу стола — ответь на него.' : hint.text;
  return (
    <div className={`screen work-screen${back ? ' back' : ''}`}>
      <div className="bar">
        <button className="icon-btn" onClick={onBack} aria-label="Назад">
          <Icon name="back" />
        </button>
        <div className="bar-title">
          <b>
            № {lab.n} · {lab.short}
          </b>
          <span>{shownTitle(lab.title)}</span>
        </div>
        <button className="icon-btn task-btn" onClick={() => setTask(true)} aria-label="Задание">
          <Icon name="book" />
        </button>
        <button className="btn small" onClick={onDone}>
          Готово
        </button>
      </div>
      <div className="work-top">
        <Steps current={2} />
        <div className={`next-step${live.fault ? ' bad' : ''}${hint.ready ? ' ready' : ''}`} role="status" aria-live="polite">
          <div className="next-step-row">
            <span className="next-step-icon">
              <Icon name={live.fault ? 'info' : 'spark'} size={20} />
            </span>
            <div className="next-step-text">
              <p>{hintText}</p>
            </div>
          </div>
          {hint.ready && (
            <button className="btn block next-done" onClick={onDone}>
              Проверить тетрадь <Icon name="chevron" size={18} />
            </button>
          )}
        </div>
      </div>
      <div className="bench-meta">
        {lesson && (
          <button
            type="button"
            className="lesson-link"
            onClick={() => onExplain(lesson.id)}
            title={`Урок: ${lesson.title}`}
            aria-label={`Открыть урок «${lesson.title}»`}
          >
            <span className="lesson-link-icon" aria-hidden="true">
              <Icon name="play" size={13} />
            </span>
            <span>Урок по теме</span>
          </button>
        )}
        <MentorCharacter
          available={mentorOn}
          title={shownTitle(lab.title)}
          step={step}
          readings={readingsLine(readings)}
          labId={lab.id}
          fault={live.fault}
          ready={hint.ready}
        />
      </div>
      <div className="work-body" data-lab={lab.id}>
        <B state={state} setState={setState} log={log} readings={readings} />
        <aside className="work-task" aria-label="Ход работы">
          <h3>Ход работы</h3>
          <ol>
            {lab.steps.map((s) => (
              <li key={s}>
                <Rich text={s} />
              </li>
            ))}
          </ol>
        </aside>
      </div>
      <Sheet open={task} onClose={() => setTask(false)}>
        <h3>Задание</h3>
        <p className="sub">{shownTitle(lab.title)}</p>
        <TaskContent lab={lab} />
        <button className="btn block ghost" onClick={() => setTask(false)}>
          К столу
        </button>
      </Sheet>
    </div>
  );
}
