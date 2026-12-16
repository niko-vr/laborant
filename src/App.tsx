import { lazy, Suspense, useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { useAsks } from './mentor/asks';
import { api, type Snapshot } from './class/api';
import { useLive } from './class/live';
import { useSession } from './class/session';
import { useStudentSync } from './class/sync';
import { flat, parseMath } from './explain/math';
import { Rich } from './explain/Rich';
import { trials } from './labs/notebook';
import { Icon } from './ui/Icon';
import type { Grade } from './data/labs';
import type { Explainer } from './explain/types';
import { upsert } from './labs/notebook';
import { ALL_LABS, labById } from './labs/registry';
import { labReport } from './labs/report';
import type { Reading } from './labs/types';
import { Home, type HomeTab } from './screens/Home';
import { Side } from './ui/Side';
import { OfflineBoundary, OfflineScreen } from './offline/OfflineScreen';

const Player = lazy(() => import('./explain/Player').then((m) => ({ default: m.Player })));
const Intro = lazy(() => import('./screens/Intro').then((m) => ({ default: m.Intro })));
const Work = lazy(() => import('./screens/Work').then((m) => ({ default: m.Work })));
const Check = lazy(() => import('./screens/Check').then((m) => ({ default: m.Check })));
const Legal = lazy(() => import('./legal/Legal').then((m) => ({ default: m.Legal })));

type Screen = 'home' | 'explain' | 'intro' | 'work' | 'check';
const ORDER: Screen[] = ['home', 'explain', 'intro', 'work', 'check'];
const query = new URLSearchParams(location.search);
const linkedId = query.get('e') ?? '';
const linkedLab = labById(query.get('lab') ?? '');
const doneKey = (id: string) => `laborant:done:${id}`;
const FLAGSHIP = 'x-4';

export function App() {
  const legal = location.pathname === '/privacy' ? 'privacy' : location.pathname === '/terms' ? 'terms' : null;
  if (legal)
    return (
      <OfflineBoundary resetKey={legal}>
        <Suspense fallback={null}>
          <Legal kind={legal} />
        </Suspense>
      </OfflineBoundary>
    );
  const [screen, setScreen] = useState<Screen>(linkedId ? 'explain' : linkedLab ? 'work' : 'home');
  const [tab, setTab] = useState<HomeTab>(linkedId ? 'topics' : 'labs');
  const [explainId, setExplainId] = useState(linkedId);
  const [explainEntry, setExplainEntry] = useState<{ id: string; ex: Explainer } | null>(null);
  const [explainFailed, setExplainFailed] = useState(false);
  const explain = explainEntry?.id === explainId ? explainEntry.ex : null;
  const linkedGrade = useRef(linkedId ? true : false);
  const [explainFrom, setExplainFrom] = useState<'home' | 'work'>('home');
  const [back, setBack] = useState(false);
  const [labId, setLabId] = useState<string>(linkedLab?.id ?? FLAGSHIP);
  const [grade, setGrade] = useState<Grade>(linkedLab?.grade ?? labById(FLAGSHIP)!.grade);

  useEffect(() => {
    setExplainFailed(false);
    if (!explainId) {
      setExplainEntry(null);
      return;
    }
    let alive = true;
    import('./explain/registry')
      .then(({ byId }) => {
        if (!alive) return;
        const ex = byId(explainId);
        if (!ex) {
          setExplainEntry(null);
          if (linkedGrade.current) {
            linkedGrade.current = false;
            setTab('labs');
            setScreen('home');
          }
          return;
        }
        setExplainEntry({ id: explainId, ex });
        if (linkedGrade.current) {
          linkedGrade.current = false;
          setGrade(ex.grade);
        }
      })
      .catch(() => {
        if (!alive) return;
        setExplainEntry(null);
        setExplainFailed(true);
      });
    return () => {
      alive = false;
    };
  }, [explainId]);
  const [benches, setBenches] = useState<Record<string, unknown>>({});
  const [readings, setReadings] = useState<Record<string, Reading[]>>({});
  const [done, setDone] = useState<Record<string, boolean>>(() =>
    Object.fromEntries(ALL_LABS.map((l) => [l.id, localStorage.getItem(doneKey(l.id)) === '1'])),
  );
  const lab = labById(labId)!;

  const go = (next: Screen) => {
    setBack(ORDER.indexOf(next) < ORDER.indexOf(screen));
    setScreen(next);
  };

  const setState = useCallback(
    (fn: (s: unknown) => unknown) => setBenches((b) => ({ ...b, [labId]: fn(labId in b ? b[labId] : labById(labId)!.initial) })),
    [labId],
  );
  const log = useCallback(
    (r: Reading) =>
      setReadings((m) => {
        const list = m[labId] ?? [];
        const same = list.find((x) => x.key === r.key && (x.trial ?? '') === (r.trial ?? ''));
        if (same && Math.abs(same.value - r.value) < 1e-9) return m;
        return { ...m, [labId]: upsert(list, r) };
      }),
    [labId],
  );

  const labReadings = readings[labId] ?? [];
  const report = useMemo(() => labReport(lab, labReadings), [lab, labReadings]);
  const [checks, setChecks] = useState<Record<string, { ok: number; bad: string[] }>>({});

  const session = useSession();
  const asks = useAsks();
  const live = useLive();
  const atLab = screen === 'intro' || screen === 'work' || screen === 'check';
  const snapshot: Snapshot = {
    summary: {
      labId: atLab ? labId : null,
      lab: atLab ? `${lab.grade} № ${lab.n} · ${lab.short}` : screen === 'explain' ? `Урок: ${explain?.title ?? ''}` : null,
      stage: screen,
      coach: screen === 'work' ? live.coach : null,
      fault: screen === 'work' ? live.fault : null,
      trials: atLab ? trials(lab.notebook, labReadings).length : 0,
      minRows: lab.notebook.minRows,
      check: atLab ? (checks[labId] ?? null) : null,
      done: Object.values(done).filter(Boolean).length,
      asks,
    },
    bench: atLab ? { labId, state: labId in benches ? benches[labId] : lab.initial, readings: labReadings } : null,
  };
  const { hints, incoming, dismiss } = useStudentSync(session, snapshot);

  const nav = (target: 'labs' | 'topics' | 'class') => {
    setTab(target);
    if (screen !== 'home') go('home');
  };

  return (
    <div className="shell">
      <Side current={screen === 'home' ? tab : screen === 'explain' ? 'topics' : 'labs'} grade={grade} setGrade={setGrade} onNav={nav} />
      <div className="app">
        <OfflineBoundary
          key={`${screen}-${labId}-${explainId}`}
          resetKey={`${screen}-${labId}-${explainId}`}
          onHome={() => {
            setExplainId('');
            setExplainEntry(null);
            go('home');
          }}
        >
        <Suspense fallback={null}>
        {screen === 'home' && (
          <Home
            key="home"
            back={back}
            grade={grade}
            setGrade={setGrade}
            done={done}
            tab={tab}
            setTab={setTab}
            onOpen={(id) => {
              setLabId(id);
              go('intro');
            }}
            onExplain={(id) => {
              setExplainFrom('home');
              setExplainId(id);
              go('explain');
            }}
            hints={hints}
          />
        )}
        {screen === 'explain' && explain && (
          <Player
            key={explainId}
            ex={explain}
            onBack={() => {
              if (explainFrom === 'work') {
                setExplainFrom('home');
                go('work');
              } else {
                go('home');
              }
            }}
          />
        )}
        {screen === 'explain' && explainFailed && (
          <OfflineScreen
            onRetry={() => window.location.reload()}
            onHome={() => {
              setExplainId('');
              setExplainEntry(null);
              setExplainFailed(false);
              go('home');
            }}
          />
        )}
        {screen === 'intro' && <Intro key={`intro-${labId}`} lab={lab} back={back} onBack={() => go('home')} onStart={() => go('work')} />}
        {screen === 'work' && (
          <Work
            key={`work-${labId}`}
            lab={lab}
            back={back}
            state={labId in benches ? benches[labId] : lab.initial}
            setState={setState}
            log={log}
            readings={labReadings}
            onBack={() => go('intro')}
            onDone={() => go('check')}
            onExplain={(id) => {
              setExplainFrom('work');
              setExplainId(id);
              go('explain');
            }}
          />
        )}
        {screen === 'check' && (
          <Check
            key={`check-${labId}`}
            lab={lab}
            report={report}
            readings={labReadings}
            onResult={(items) => setChecks((c) => ({ ...c, [labId]: { ok: items.filter((i) => i.ok).length, bad: items.filter((i) => !i.ok).map((i) => i.label.replace(/\$([^$]+)\$/g, (_, t: string) => flat(parseMath(t)))) } }))}
            onBack={() => go('work')}
            onPage={
              session?.role === 'student'
                ? (image) => {
                    void api.page(session.token, image).catch(() => undefined);
                  }
                : undefined
            }
            onFinish={() => {
              localStorage.setItem(doneKey(labId), '1');
              setDone((d) => ({ ...d, [labId]: true }));
              go('home');
            }}
          />
        )}
        </Suspense>
        </OfflineBoundary>
        {incoming.length > 0 && (
          <div className="hint-toast" role="alert">
            <span className="note-badge">
              <Icon name="spark" size={14} />
            </span>
            <div>
              <b>Подсказка наставника</b>
              <p>
                <Rich text={incoming[0].text} />
              </p>
            </div>
            <button className="btn small" onClick={() => dismiss(incoming[0].id)}>
              Понятно
            </button>
          </div>
        )}
      </div>
    </div>
  );
}
