import { lazy, Suspense, useState } from 'react';
import { GRADES, LABS, shownTitle, type Grade } from '../data/labs';
import { labFor } from '../labs/registry';
import { Icon } from '../ui/Icon';
import { OfflineBoundary } from '../offline/OfflineScreen';
const Topics = lazy(() => import('./Topics').then((m) => ({ default: m.Topics })));
const ClassPanel = lazy(() => import('../class/ClassPanel').then((m) => ({ default: m.ClassPanel })));
import type { Hint } from '../class/api';

export type HomeTab = 'labs' | 'topics' | 'class';

type Props = {
  grade: Grade;
  setGrade: (g: Grade) => void;
  done: Record<string, boolean>;
  onOpen: (id: string) => void;
  back: boolean;
  tab: HomeTab;
  setTab: (t: HomeTab) => void;
  onExplain: (id: string) => void;
  hints: Hint[];
};

export function Home({ grade, setGrade, done, onOpen, back, tab, setTab, onExplain, hints }: Props) {
  const [soon, setSoon] = useState<string | null>(null);
  const total = Object.values(LABS).reduce((s, l) => s + l.length, 0);
  const doneCount = Object.values(done).filter(Boolean).length;

  return (
    <div className={`screen home${back ? ' back' : ''}`}>
      <div className="scroll">
        <div className="home-top">
          <div className="wordmark">
            <span className="mark">
              <svg width="18" height="18" viewBox="0 0 24 24" fill="#fff" aria-hidden>
                <path d="M13 3L5 13.5h6L10 21l8-10.5h-6z" />
              </svg>
            </span>
            Лаборант
          </div>
        </div>

        <div className="grades" role="tablist" aria-label="Класс">
          {GRADES.map((g) => (
            <button key={g} className="grade" aria-pressed={g === grade} onClick={() => setGrade(g)}>
              {g}
            </button>
          ))}
        </div>

        <div className="tabs seg" role="tablist" aria-label="Разделы">
          <button aria-pressed={tab === 'labs'} onClick={() => setTab('labs')}>
            Работы
          </button>
          <button aria-pressed={tab === 'topics'} onClick={() => setTab('topics')}>
            Темы
          </button>
          <button aria-pressed={tab === 'class'} onClick={() => setTab('class')}>
            Мой класс
          </button>
        </div>

        {tab === 'topics' && (
          <OfflineBoundary key={`topics-${grade}`} resetKey={`topics-${grade}`}>
            <Suspense fallback={null}>
              <Topics grade={grade} onOpen={onExplain} />
            </Suspense>
          </OfflineBoundary>
        )}
        {tab === 'class' && (
          <OfflineBoundary key={`class-${grade}`} resetKey={`class-${grade}`}>
            <Suspense fallback={null}>
              <ClassPanel hints={hints} />
            </Suspense>
          </OfflineBoundary>
        )}

        {tab === 'labs' && (
          <div className="list-head">
            <h2>Лабораторные работы</h2>
            {doneCount > 0 && <span className="list-count">{doneCount} из {total} выполнено</span>}
          </div>
        )}
        {tab === 'labs' && (
          <div className="list">
            {LABS[grade].map((item) => {
              const lab = labFor(grade, item.n, item.level);
              const isDone = lab && done[lab.id];
              const key = `${grade}-${item.n}${item.level === 'advanced' ? 'a' : ''}`;
              return (
                <button
                  key={key}
                  className={`row${lab ? (isDone ? ' ready done' : ' ready') : ' soon'}`}
                  onClick={() => (lab ? onOpen(lab.id) : setSoon(key))}
                >
                  <span className="num">{isDone ? <Icon name="check" size={18} /> : `${item.n}${item.level === 'advanced' ? '*' : ''}`}</span>
                  <span className="row-main">
                    <span className="row-title">
                      {shownTitle(item.title)}
                      {item.level === 'advanced' && <small className="level">* повышенный уровень</small>}
                    </span>
                  </span>
                  {lab ? (
                    <Icon name="chevron" size={18} />
                  ) : (
                    <span className="tag">{soon === key ? 'в прототипе нет' : 'скоро'}</span>
                  )}
                </button>
              );
            })}
          </div>
        )}
        <div className="home-legal">
          <a href="/privacy">Политика конфиденциальности</a>
          <span>·</span>
          <a href="/terms">Условия использования</a>
        </div>
      </div>
    </div>
  );
}
