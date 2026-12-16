import type { Grade } from '../data/labs';

const points = (n: number) => {
  const n10 = n % 10;
  const n100 = n % 100;
  if (n10 === 1 && n100 !== 11) return 'пункт';
  if (n10 >= 2 && n10 <= 4 && (n100 < 12 || n100 > 14)) return 'пункта';
  return 'пунктов';
};
import { THEMES } from '../data/themes';
import { EXPLAINERS } from '../explain/registry';
import { Icon } from '../ui/Icon';

export function Topics({ grade, onOpen }: { grade: Grade; onOpen: (id: string) => void }) {
  return (
    <>
      <div className="section-title">{grade} класс · темы</div>
      <div className="themes">
      {THEMES[grade].map((theme) => {
        const list = EXPLAINERS.filter((e) => e.grade === grade && e.theme === theme.n);
        const covered = new Set(list.flatMap((e) => [e.title, ...(e.also ?? [])]));
        const missing = (theme.items ?? []).filter((item) => !covered.has(item));
        return (
          <div className="theme-card" key={theme.n}>
            <div className="theme-head">
              <span>Тема {theme.n}</span>
              <b>{theme.title}</b>
            </div>
            {list.map((e) => (
              <div key={e.id}>
                <button className="row ready" data-open-explainer={e.id} onClick={() => onOpen(e.id)}>
                  <span className="play-dot">
                    <Icon name="play" size={16} />
                  </span>
                  <span className="row-title">{e.title}</span>
                  <Icon name="chevron" size={18} />
                </button>
                {e.also && e.also.length > 0 && (
                  <details className="theme-also">
                    <summary>Ещё {e.also.length} {points(e.also.length)} в этом уроке</summary>
                    <ul>
                      {e.also.map((item) => (
                        <li key={item}>{item}</li>
                      ))}
                    </ul>
                  </details>
                )}
              </div>
            ))}
            {list.length === 0 && <div className="theme-rest">Объяснения скоро</div>}
            {missing.length > 0 && (
              <details className="theme-gap">
                <summary>Пока без урока: {missing.length}</summary>
                <ul>
                  {missing.map((item) => (
                    <li key={item}>{item}</li>
                  ))}
                </ul>
              </details>
            )}
          </div>
        );
      })}
      </div>
    </>
  );
}
