import { GRADES, type Grade } from '../data/labs';
import { Icon } from './Icon';

type Section = 'labs' | 'topics' | 'class';

/** Боковая навигация для планшета в альбомной ориентации и компьютера (скрыта на телефоне). */
export function Side({ current, grade, setGrade, onNav }: { current: Section; grade: Grade; setGrade: (g: Grade) => void; onNav: (s: Section) => void }) {
  return (
    <nav className="side" aria-label="Разделы">
      <div className="wordmark">
        <span className="mark">
          <svg width="18" height="18" viewBox="0 0 24 24" fill="#fff" aria-hidden>
            <path d="M13 3L5 13.5h6L10 21l8-10.5h-6z" />
          </svg>
        </span>
        Лаборант
      </div>
      <div className="side-items">
        <button className="side-item" aria-current={current === 'labs' ? 'page' : undefined} onClick={() => onNav('labs')}>
          <Icon name="flask" size={20} />
          Лабораторные
        </button>
        <button className="side-item" aria-current={current === 'topics' ? 'page' : undefined} onClick={() => onNav('topics')}>
          <Icon name="play" size={20} />
          Уроки по темам
        </button>
        <button className="side-item" aria-current={current === 'class' ? 'page' : undefined} onClick={() => onNav('class')}>
          <Icon name="users" size={20} />
          Мой класс
        </button>
      </div>
      <div className="side-label">Класс</div>
      <div className="side-grades">
        {GRADES.map((g) => (
          <button
            key={g}
            className="grade"
            aria-pressed={g === grade}
            aria-label={`${g} класс`}
            data-tooltip={`${g} класс`}
            onClick={() => setGrade(g)}
          >
            {g}
          </button>
        ))}
      </div>
      <div className="side-legal">
        <a href="/privacy">Политика конфиденциальности</a>
        <a href="/terms">Условия использования</a>
      </div>
    </nav>
  );
}
