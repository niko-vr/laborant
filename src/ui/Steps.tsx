import { Icon } from './Icon';

const STEPS = ['Задание', 'Опыт', 'Проверка'] as const;

/** Полоса этапов работы: где ученик сейчас и что будет дальше. */
export function Steps({ current }: { current: 1 | 2 | 3 }) {
  return (
    <ol className="steps-bar" aria-label="Этапы работы">
      {STEPS.map((title, i) => {
        const n = i + 1;
        const state = n < current ? 'done' : n === current ? 'on' : '';
        return (
          <li key={title} className={state} aria-current={n === current ? 'step' : undefined}>
            <span className="steps-num">{n < current ? <Icon name="check" size={14} stroke={3} /> : n}</span>
            <span className="steps-title">{title}</span>
          </li>
        );
      })}
    </ol>
  );
}
