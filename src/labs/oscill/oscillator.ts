import { useCallback, useEffect, useRef, useState } from 'react';

/** Лёгкое затухание: за десять периодов амплитуда падает примерно на треть. */
export const ZETA = 0.006;

export type OscKind = 'pendulum' | 'spring';

export type OscState = {
  /** Угол, рад, или смещение от равновесия, м. */
  x: number;
  v: number;
  /** Сколько раз груз вернулся на сторону, с которой его отпустили. */
  count: number;
  /** 1 — уже сходил в другую сторону и идёт обратно. */
  phase: 0 | 1;
};

export function acceleration(x: number, v: number, omega0: number, zeta: number, kind: OscKind) {
  const restore = kind === 'pendulum' ? Math.sin(x) : x;
  return -omega0 * omega0 * restore - 2 * zeta * omega0 * v;
}

/** Один шаг Хьюна. Полное колебание считается по возврату скорости через нуль на стороне отпускания. */
export function stepOsc(s: OscState, omega0: number, zeta: number, kind: OscKind, dt: number): OscState {
  const a1 = acceleration(s.x, s.v, omega0, zeta, kind);
  const xE = s.x + s.v * dt;
  const vE = s.v + a1 * dt;
  const a2 = acceleration(xE, vE, omega0, zeta, kind);
  const v = s.v + ((a1 + a2) / 2) * dt;
  const x = s.x + ((s.v + vE) / 2) * dt;
  let phase = s.phase;
  let count = s.count;
  if (s.v <= 0 && v > 0) phase = 1;
  if (phase === 1 && s.v > 0 && v <= 0 && x > 0) {
    count += 1;
    phase = 0;
  }
  return { x, v, count, phase };
}

export function advanceOsc(s: OscState, omega0: number, zeta: number, kind: OscKind, dt: number, sub = 0.001): OscState {
  let left = Math.max(0, dt);
  let cur = s;
  while (left > 1e-9) {
    const h = Math.min(sub, left);
    cur = stepOsc(cur, omega0, zeta, kind, h);
    left -= h;
  }
  return cur;
}

/** Время n колебаний из покоя в точке amp и амплитуда в момент n-го возврата. */
export function oscillationTime(n: number, omega0: number, amp: number, kind: OscKind, zeta = ZETA) {
  let s: OscState = { x: amp, v: 0, count: 0, phase: 0 };
  let t = 0;
  const limit = ((n + 1) * 2 * Math.PI) / omega0 + 2;
  const h = 0.0005;
  while (s.count < n && t < limit) {
    s = stepOsc(s, omega0, zeta, kind, h);
    t += h;
  }
  return { time: t, x: s.x, count: s.count };
}

export type Pose = 'rest' | 'held' | 'swing';

export type ClockSnap = {
  x: number;
  pose: Pose;
  /** Законченные колебания с момента пуска секундомера. Пока он стоит — последнее значение. */
  count: number;
  t: number;
  running: boolean;
  /** Ученик остановил секундомер, и за это время было хотя бы одно колебание. */
  stopped: boolean;
};

const empty = (): OscState => ({ x: 0, v: 0, count: 0, phase: 0 });

/**
 * Маятник и секундомер на одном кадре. Интегрирование идёт в реальном времени
 * и останавливается, когда качание затухло, а секундомер выключен.
 */
export function useLabClock(omega0: number, kind: OscKind) {
  const sim = useRef<OscState>(empty());
  const omega = useRef(omega0);
  const kindRef = useRef(kind);
  omega.current = omega0;
  kindRef.current = kind;

  const pose = useRef<Pose>('rest');
  const aim = useRef(0);
  const watch = useRef(false);
  const origin = useRef(0);
  const baseline = useRef(0);
  const frozenT = useRef(0);
  const frozenCount = useRef(0);
  const stopped = useRef(false);
  const [gen, setGen] = useState(0);
  const [snap, setSnap] = useState<ClockSnap>({ x: 0, pose: 'rest', count: 0, t: 0, running: false, stopped: false });

  const publish = useCallback(() => {
    const x = pose.current === 'swing' ? sim.current.x : pose.current === 'held' ? aim.current : 0;
    const t = watch.current ? (performance.now() - origin.current) / 1000 : frozenT.current;
    const count = watch.current ? Math.max(0, sim.current.count - baseline.current) : frozenCount.current;
    setSnap({ x, pose: pose.current, count, t, running: watch.current, stopped: stopped.current });
  }, []);

  const kick = useCallback(() => setGen((g) => g + 1), []);

  useEffect(() => {
    if (pose.current !== 'swing' && !watch.current) return;
    let dead = false;
    let raf = 0;
    let last = performance.now();
    const tick = (now: number) => {
      if (dead) return;
      const dt = Math.min(0.05, Math.max(0, (now - last) / 1000));
      last = now;
      if (pose.current === 'swing') {
        const w0 = Math.max(0.3, omega.current);
        sim.current = advanceOsc(sim.current, w0, ZETA, kindRef.current, dt);
        const amp = Math.hypot(sim.current.x, sim.current.v / w0);
        if (amp < 0.012) {
          pose.current = 'rest';
          aim.current = 0;
          sim.current = { x: 0, v: 0, count: sim.current.count, phase: 0 };
        }
      }
      const x = pose.current === 'swing' ? sim.current.x : pose.current === 'held' ? aim.current : 0;
      const t = watch.current ? (now - origin.current) / 1000 : frozenT.current;
      const count = watch.current ? Math.max(0, sim.current.count - baseline.current) : frozenCount.current;
      setSnap({ x, pose: pose.current, count, t, running: watch.current, stopped: stopped.current });
      if (!dead && (pose.current === 'swing' || watch.current)) raf = requestAnimationFrame(tick);
    };
    raf = requestAnimationFrame(tick);
    return () => {
      dead = true;
      cancelAnimationFrame(raf);
    };
  }, [gen]);

  const hold = useCallback(
    (amp: number) => {
      pose.current = 'held';
      aim.current = amp;
      sim.current = { x: amp, v: 0, count: 0, phase: 0 };
      publish();
    },
    [publish],
  );

  const setAim = useCallback(
    (amp: number) => {
      pose.current = 'held';
      aim.current = amp;
      publish();
    },
    [publish],
  );

  const release = useCallback(() => {
    if (pose.current !== 'held' || Math.abs(aim.current) < 0.012) {
      pose.current = 'rest';
      aim.current = 0;
      publish();
      return;
    }
    sim.current = { x: aim.current, v: 0, count: 0, phase: 0 };
    pose.current = 'swing';
    if (watch.current) {
      origin.current = performance.now();
      baseline.current = 0;
      stopped.current = false;
    }
    kick();
  }, [kick, publish]);

  const startWatch = useCallback(() => {
    if (pose.current === 'held' && Math.abs(aim.current) > 0.012) {
      sim.current = { x: aim.current, v: 0, count: 0, phase: 0 };
      pose.current = 'swing';
      baseline.current = 0;
    } else {
      baseline.current = sim.current.count;
    }
    origin.current = performance.now();
    watch.current = true;
    stopped.current = false;
    frozenT.current = 0;
    frozenCount.current = 0;
    kick();
  }, [kick]);

  const stopWatch = useCallback(() => {
    if (!watch.current) return;
    const t = (performance.now() - origin.current) / 1000;
    const count = Math.max(0, sim.current.count - baseline.current);
    watch.current = false;
    frozenT.current = t;
    frozenCount.current = count;
    stopped.current = count >= 1;
    publish();
  }, [publish]);

  const toggleWatch = useCallback(() => {
    if (watch.current) stopWatch();
    else startWatch();
  }, [startWatch, stopWatch]);

  const rest = useCallback(() => {
    pose.current = 'rest';
    aim.current = 0;
    sim.current = empty();
    watch.current = false;
    stopped.current = false;
    frozenT.current = 0;
    frozenCount.current = 0;
    publish();
  }, [publish]);

  return { snap, hold, setAim, release, toggleWatch, rest };
}
