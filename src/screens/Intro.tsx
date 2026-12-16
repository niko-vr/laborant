import { F } from '../explain/math';
import { Rich } from '../explain/Player';
import { shownTitle } from '../data/labs';
import type { LabModule } from '../labs/types';
import { Icon } from '../ui/Icon';
import { Steps } from '../ui/Steps';

export function TaskContent({ lab }: { lab: LabModule<any> }) {
  const nb = lab.notebook;
  const formulas = (nb.derived ?? []).map((d) => d.formula).concat(nb.result?.formula ? [nb.result.formula] : []);
  return (
    <>
      <div className="card-block">
        <h3>Цель</h3>
        <p>{lab.goal}</p>
      </div>
      <div className="card-block">
        <h3>Оборудование</h3>
        <ul className="equip-list">
          {lab.equipment.map((e) => (
            <li key={e.title}>
              {e.title}
              {e.note && <span> · {e.note}</span>}
            </li>
          ))}
        </ul>
      </div>
      <div className="card-block">
        <h3>Ход работы</h3>
        <ol className="steps-list">
          {lab.steps.map((s) => (
            <li key={s}>
              <Rich text={s} />
            </li>
          ))}
        </ol>
      </div>
      <div className="card-block" role="group" aria-label="В тетрадь">
        <p>
          Таблица:{' '}
          {[...(nb.trial ? [nb.trial.label] : []), ...nb.columns.map((c) => `$${c.label},\\ ${c.unit}$`), ...(nb.derived ?? []).map((d) => `$${d.label},\\ ${d.unit}$`)].map((h, k) => (
            <span key={h}>
              {k > 0 && ' · '}
              <Rich text={h} />
            </span>
          ))}
          . Опытов — не меньше {nb.minRows}.
        </p>
        {formulas.map((f) => (
          <div key={f} className="intro-formula">
            <F tex={f} />
          </div>
        ))}
      </div>
    </>
  );
}

export function Intro({ lab, onBack, onStart, back }: { lab: LabModule<any>; onBack: () => void; onStart: () => void; back: boolean }) {
  return (
    <div className={`screen intro-screen${back ? ' back' : ''}`}>
      <div className="bar">
        <button className="icon-btn" onClick={onBack} aria-label="Назад">
          <Icon name="back" />
        </button>
        <div className="bar-title">
          <b>Лабораторная № {lab.n}</b>
          <span>
            {lab.grade} класс{lab.level === 'advanced' ? ' · повышенный уровень' : ''}
          </span>
        </div>
      </div>
      <div className="scroll">
        <div className="intro">
          <Steps current={1} />
          <h1>{shownTitle(lab.title)}</h1>
          <TaskContent lab={lab} />
        </div>
      </div>
      <div className="footer">
        <button className="btn block" onClick={onStart}>
          К столу
        </button>
      </div>
    </div>
  );
}
