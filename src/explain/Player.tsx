import { useCallback, useEffect, useLayoutEffect, useRef, useState } from 'react';
import { THEMES } from '../data/themes';
import { Ask } from '../mentor/Ask';
import { Icon } from '../ui/Icon';
import { F, flat, parseMath } from './math';
import { fitFormulaSize } from './formulaFit';
import { legend, symTex } from './symbols';
import { type Beat, type Explainer, type Params } from './types';
import { useVoice } from './voice';
import { Rich } from './Rich';
export { Rich } from './Rich';

type Mode = 'story' | 'quiz' | 'free';

const fmtValue = (v: number, digits = 0) => v.toFixed(digits).replace('.', ',').replace(/^-/, '−');

/** Сколько секунд на одну строку решения в примере. */
const STEP_S = 1.7;

const speakable = (text: string) => text.replace(/\$([^$]+)\$/g, (_, tex: string) => flat(parseMath(tex)));

export function beatSeconds(b: Beat) {
  if (b.ms) return b.ms / 1000;
  const words = speakable(b.say ?? b.caption).split(/\s+/).length;
  const read = 1.2 + words * 0.36;
  const extra = b.kind === 'example' ? ((b.steps?.length ?? 0) + 1) * STEP_S : b.kind === 'formula' || b.kind === 'summary' ? 1.5 : 0;
  return Math.max(3.2, Math.min(18, read + extra));
}

/** Как читается греческая буква — чтобы ν («ню») не путали с v. */
const SAY: Record<string, string> = {
  α: 'альфа', β: 'бета', γ: 'гамма', δ: 'дельта', Δ: 'дельта', ε: 'эпсилон', η: 'эта', θ: 'тета', λ: 'лямбда', μ: 'мю',
  ν: 'ню', π: 'пи', ρ: 'ро', σ: 'сигма', τ: 'тау', φ: 'фи', Φ: 'фи', ω: 'омега', Ω: 'омега',
};

export function Player({ ex, onBack }: { ex: Explainer; onBack: () => void }) {
  const [mode, setMode] = useState<Mode>('story');
  const [beat, setBeat] = useState(0);
  const [t, setT] = useState(0);
  const [playing, setPlaying] = useState(true);
  const [free, setFree] = useState<Params>(ex.initial);
  const voice = useVoice();
  const tRef = useRef(0);
  const beatRef = useRef(0);
  const modeRef = useRef<Mode>('story');
  modeRef.current = mode;
  beatRef.current = beat;

  const b = ex.beats[beat];

  const goBeat = useCallback(
    (i: number) => {
      const next = Math.max(0, Math.min(ex.beats.length - 1, i));
      tRef.current = 0;
      setT(0);
      setBeat(next);
      setPlaying(true);
    },
    [ex.beats.length],
  );

  // озвучка текущего шага
  useEffect(() => {
    if (mode !== 'story' || !playing) {
      voice.stop();
      return;
    }
    voice.say(speakable(b.say ?? b.caption));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [beat, mode, playing, voice.on]);

  useEffect(() => () => voice.stop(), [voice]);

  useEffect(() => {
    if (!playing) return;
    let raf = 0;
    let last = performance.now();
    const tick = (now: number) => {
      const dt = Math.min(0.05, (now - last) / 1000);
      last = now;
      tRef.current += dt;
      if (modeRef.current === 'story') {
        const cur = ex.beats[beatRef.current];
        const d = beatSeconds(cur);
        const voiceBusy = voice.speaking() && tRef.current < d * 2.5;
        if (tRef.current >= d && !voiceBusy) {
          if (beatRef.current < ex.beats.length - 1) {
            beatRef.current += 1;
            tRef.current = 0;
            setBeat(beatRef.current);
          } else {
            setT(d);
            setPlaying(false);
            return;
          }
        }
      }
      setT(tRef.current);
      raf = requestAnimationFrame(tick);
    };
    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
  }, [playing, ex.beats, voice]);

  const storyParams = { ...ex.initial, ...b.params };
  const params = mode === 'free' ? free : storyParams;
  const ended = mode === 'story' && beat === ex.beats.length - 1 && !playing;
  const theme = THEMES[ex.grade].find((th) => th.n === ex.theme);
  const setParam = useCallback((key: string, value: number) => {
    if (modeRef.current === 'free') setFree((p) => ({ ...p, [key]: value }));
  }, []);

  useEffect(() => {
    if (mode !== 'story') return;
    const key = (e: KeyboardEvent) => {
      if ((e.target as Element | null)?.closest('input, textarea, select, [role="slider"]')) return;
      if (e.key === ' ') {
        e.preventDefault();
        if (ended) goBeat(0);
        else setPlaying((p) => !p);
      } else if (e.key === 'ArrowRight') goBeat(Math.min(beat + 1, ex.beats.length - 1));
      else if (e.key === 'ArrowLeft') goBeat(Math.max(beat - 1, 0));
    };
    window.addEventListener('keydown', key);
    return () => window.removeEventListener('keydown', key);
  }, [mode, beat, ended, goBeat, ex.beats.length]);

  const toFree = () => {
    setMode('free');
    setFree({ ...ex.initial, ...ex.beats[ex.beats.length - 1].params });
    tRef.current = 0;
    setT(0);
    setPlaying(true);
  };
  const toStory = () => {
    setMode('story');
    goBeat(0);
  };
  const toQuiz = () => {
    voice.stop();
    setMode('quiz');
    setPlaying(true);
  };

  const { Scene } = ex;

  return (
    <div className="screen lesson-screen">
      <Ask
        place="lesson"
        title={ex.title}
        step={mode === 'story' ? b.caption : mode === 'quiz' ? 'Проверка по этому уроку' : 'Свободный опыт по этому уроку'}
        readings=""
      />
      <div className="bar">
        <button className="icon-btn" onClick={onBack} aria-label="Назад">
          <Icon name="back" />
        </button>
        <div className="bar-title clamp">
          <b>{ex.title}</b>
          <span>
            {ex.grade} · {theme?.title}
          </span>
        </div>
        {voice.available && (
          <button className="icon-btn" onClick={voice.toggle} aria-label={voice.on ? 'Выключить озвучку' : 'Включить озвучку'} aria-pressed={voice.on}>
            <Icon name={voice.on ? 'sound' : 'mute'} />
          </button>
        )}
        <div className="seg" role="tablist">
          <button aria-pressed={mode !== 'free'} onClick={toStory}>
            Урок
          </button>
          <button aria-pressed={mode === 'free'} onClick={toFree}>
            Сам
          </button>
        </div>
      </div>

      {mode === 'story' && (
        <div className="stories" aria-hidden>
          {ex.beats.map((x, i) => (
            <span key={i} className={i > 0 && x.chapter !== ex.beats[i - 1].chapter ? 'gap' : undefined}>
              <i style={{ transform: `scaleX(${i < beat ? 1 : i > beat ? 0 : Math.min(1, t / beatSeconds(x))})` }} />
            </span>
          ))}
        </div>
      )}

      <div className="scroll">
        <div className={`lesson${mode === 'quiz' ? ' quiz-mode' : ''}`}>
          <div className={`lesson-stage${mode === 'story' && b.kind && b.kind !== 'scene' ? ' compact' : ''}${mode === 'story' && b.kind === 'formula' ? ' formula-step' : ''}`}>
            <div
              key={mode === 'free' ? 'free' : `beat-${beat}`}
              className="stage-wrap"
              data-explainer={ex.id}
              data-beat={mode === 'free' ? 'free' : beat}
              onClick={(e) => {
                if (mode !== 'story') return;
                const r = e.currentTarget.getBoundingClientRect();
                goBeat(e.clientX - r.left < r.width / 3 ? beat - 1 : beat + 1);
              }}
            >
              <Scene params={params} t={t} beat={mode === 'free' ? null : beat} setParam={setParam} />
            </div>
          </div>

          <div className="lesson-side">
            {mode === 'story' && (
              <>
                <div className="caption" key={beat} aria-live="polite">
                  <Rich text={b.caption} />
                </div>
                <BeatCard b={b} t={t} glossary={ex.glossary} key={`card-${beat}`} />
                <div className="story-controls">
                  <button className="icon-btn ctl" onClick={() => goBeat(beat - 1)} aria-label="Назад по шагам" disabled={beat === 0}>
                    <Icon name="back" />
                  </button>
                  <button className="icon-btn ctl primary" onClick={() => (ended ? goBeat(0) : setPlaying((p) => !p))} aria-label={playing ? 'Пауза' : 'Играть'}>
                    <Icon name={playing ? 'pause' : ended ? 'replay' : 'play'} />
                  </button>
                  <button className="icon-btn ctl" onClick={() => goBeat(beat + 1)} aria-label="Дальше по шагам" disabled={beat === ex.beats.length - 1}>
                    <Icon name="chevron" />
                  </button>
                  {ex.quiz?.length ? (
                    <button className={`btn small${ended ? '' : ' ghost'}`} onClick={toQuiz}>
                      Проверь себя
                    </button>
                  ) : (
                    <button className={`btn small${ended ? '' : ' ghost'}`} onClick={toFree}>
                      Попробовать самому
                    </button>
                  )}
                </div>
              </>
            )}

            {mode === 'quiz' && ex.quiz && <Quiz questions={ex.quiz} onFree={toFree} onReplay={toStory} />}

            {mode === 'free' && (
              <div className="controls">
                {ex.controls.map((c) => (
                  <label key={c.key} className="control">
                    <span className="control-head">
                      <span>
                        <Rich text={c.label} />
                      </span>
                      <b>
                        {c.options
                          ? c.options[Math.round((free[c.key] - c.min) / c.step)]
                          : `${fmtValue(free[c.key], c.digits)}${c.unit ? (c.unit.startsWith('·') ? ` · ${c.unit.slice(1)}` : ` ${c.unit}`) : ''}`}
                      </b>
                    </span>
                    <input
                      type="range"
                      min={c.min}
                      max={c.max}
                      step={c.step}
                      value={free[c.key]}
                      data-control={c.key}
                      onChange={(e) => setFree((p) => ({ ...p, [c.key]: Number(e.target.value) }))}
                      style={{ ['--fill' as string]: `${((free[c.key] - c.min) / (c.max - c.min)) * 100}%` }}
                    />
                  </label>
                ))}
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}

/** Крупная формула ужимается, пока не влезает в карточку. Ниже 18px переносится. */
function FittedFormula({ tex, hl }: { tex: string; hl?: string[] }) {
  const box = useRef<HTMLDivElement>(null);
  const [size, setSize] = useState(30);
  const [wrap, setWrap] = useState(false);
  useLayoutEffect(() => {
    const el = box.current;
    const math = el?.querySelector('.math') as HTMLElement | null;
    if (!el || !math) return;
    const max = el.clientWidth >= 520 ? 38 : 30;
    const min = 18;
    math.style.fontSize = `${max}px`;
    const natural = math.scrollWidth;
    let s = fitFormulaSize(natural, el.clientWidth, max, min);
    math.style.fontSize = `${s}px`;
    if (s > min && math.scrollWidth > el.clientWidth) {
      s -= 1;
      math.style.fontSize = `${s}px`;
    }
    setSize(s);
    setWrap(math.scrollWidth > el.clientWidth + 1);
  }, [tex, hl]);
  return (
    <div className="formula-big" ref={box}>
      <F tex={tex} hl={hl} size={size} className={wrap ? 'wrap' : undefined} />
    </div>
  );
}

function BeatCard({ b, t, glossary }: { b: Beat; t: number; glossary: Explainer['glossary'] }) {
  if (b.kind === 'formula' && b.formula) {
    const items = legend(b.formula, glossary);
    const present = new Set(items.map((i) => i.sym));
    const asked = (b.hl ?? []).filter((s) => present.has(s));
    // Акцент тратится на искомую величину. Если подсвечены все буквы, оранжевым остаётся только результат слева.
    const focus = asked.length > 0 && asked.length < items.length ? asked : items.slice(0, 1).map((i) => i.sym);
    const lit = new Set(focus);
    return (
      <div className="lesson-card formula-card">
        <FittedFormula tex={b.formula} hl={focus} />
        <ul className="legend">
          {items.map(({ sym, meaning }) => (
            <li key={sym} className={lit.size === 0 || lit.has(sym) ? 'lit' : undefined} data-sym={sym}>
              <span className="legend-sym">
                <F tex={symTex(sym)} />
                {SAY[sym[0]] && <small className="legend-say">{SAY[sym[0]]}</small>}
              </span>
              <span>
                {meaning?.name ?? '—'}
                {meaning?.unit && <em>, {meaning.unit}</em>}
              </span>
            </li>
          ))}
        </ul>
      </div>
    );
  }
  if (b.kind === 'example') {
    const shown = Math.min(b.steps?.length ?? 0, Math.floor(t / STEP_S));
    return (
      <div className="lesson-card example-card">
        {b.given && (
          <div className="given">
            <span className="card-label">Дано</span>
            {b.given.map((g, i) => (
              <div key={i}>
                <F tex={g} />
              </div>
            ))}
          </div>
        )}
        <div className="solution">
          <span className="card-label">Решение</span>
          {b.steps?.map((s, i) => (
            <div key={i} className={i < shown ? 'step on' : 'step'}>
              <F tex={s} />
            </div>
          ))}
        </div>
      </div>
    );
  }
  if (b.kind === 'summary' && b.points) {
    return (
      <div className="lesson-card summary-card">
        <span className="card-label">Запомни</span>
        <ol>
          {b.points.map((p, i) => (
            <li key={i}>
              <Rich text={p} />
            </li>
          ))}
        </ol>
      </div>
    );
  }
  return null;
}

function Quiz({ questions, onFree, onReplay }: { questions: NonNullable<Explainer['quiz']>; onFree: () => void; onReplay: () => void }) {
  const [i, setI] = useState(0);
  const [picked, setPicked] = useState<number | null>(null);
  const [score, setScore] = useState(0);
  const done = i >= questions.length;

  if (done) {
    return (
      <div className="lesson-card quiz-card quiz-done">
        <span className="card-label">Проверь себя</span>
        <div className="quiz-score">
          {score} из {questions.length}
        </div>
        <p>{score === questions.length ? 'Тема понята.' : 'Посмотри урок ещё раз — ответ там есть.'}</p>
        <div className="quiz-actions">
          <button className="btn small ghost" onClick={onReplay}>
            Пересмотреть
          </button>
          <button className="btn small" onClick={onFree}>
            Попробовать самому
          </button>
        </div>
      </div>
    );
  }

  const q = questions[i];
  return (
    <div className="lesson-card quiz-card">
      <span className="card-label">
        Вопрос {i + 1} из {questions.length}
      </span>
      <div className="quiz-q">
        <Rich text={q.q} />
      </div>
      <div className="quiz-options">
        {q.options.map((o, k) => {
          const state = picked === null ? '' : k === q.correct ? ' right' : k === picked ? ' wrong' : ' dim';
          return (
            <button
              key={k}
              className={`quiz-option${state}`}
              disabled={picked !== null}
              data-quiz-option={k}
              onClick={() => {
                setPicked(k);
                if (k === q.correct) setScore((s) => s + 1);
              }}
            >
              <Rich text={o} />
              {state === ' right' && <span className="quiz-mark" aria-label="верно">✓</span>}
              {state === ' wrong' && <span className="quiz-mark" aria-label="неверно">✕</span>}
            </button>
          );
        })}
      </div>
      {picked !== null && (
        <div className={`quiz-why${picked === q.correct ? ' right' : ''}`} aria-live="polite">
          <p>
            <b>{picked === q.correct ? 'Верно. ' : 'Не совсем. '}</b>
            <Rich text={q.why} />
          </p>
          <button
            className="btn small"
            onClick={() => {
              setPicked(null);
              setI((x) => x + 1);
            }}
          >
            {i === questions.length - 1 ? 'Итог' : 'Дальше'}
          </button>
        </div>
      )}
    </div>
  );
}
