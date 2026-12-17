import { useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState, type CSSProperties, type PointerEvent as RPointerEvent } from 'react';
import { createPortal } from 'react-dom';
import { pointInBox, pointOverTray, type Box } from './dragTarget';
import { diagnose, explain, type Finding } from '../circuit/diagnose';
import { RHEOSTAT_MIN_POS, solve, type End, type PartKind, type Placed, type Solution, type Wire } from '../circuit/solver';
import type { LabConfig, Meter } from '../data/configs';
import { reportLive } from '../class/live';
import type { X4Guide } from '../labs/circuits/x4Guide';
import { Icon } from '../ui/Icon';
import { useMotion } from '../motion';
import { ReadoutPopover } from './ReadoutPopover';
import { placeReadout, readoutSizes, scaleHeight, type Rect } from './readoutPlacement';
import {
  KeyBody,
  JunctionBody,
  LampBody,
  MeterBody,
  NAMES,
  needleAngle,
  PartIcon,
  Post,
  ResistorBody,
  RheostatBody,
  SIZE,
  SLIDER,
  SourceBody,
  TERMINAL_POS,
} from './parts';
import { lampLevel, wireFlow } from './explainMotion';
import { buzz } from './useSpring';

const HIT = 30;

type Drag =
  | { kind: 'part'; id: PartKind; ox: number; oy: number; sx: number; sy: number; moved: boolean; overTray: boolean }
  | { kind: 'tray'; id: PartKind; cx: number; cy: number; sx: number; sy: number; moved: boolean }
  | { kind: 'wire'; from: End; x: number; y: number; sx: number; sy: number; moved: boolean }
  | { kind: 'slider'; sx: number; sy: number; moved: boolean };

type Props = {
  lab: LabConfig;
  parts: Placed[];
  wires: Wire[];
  setParts: (fn: (p: Placed[]) => Placed[]) => void;
  setWires: (fn: (w: Wire[]) => Wire[]) => void;
  /** Цепь простояла без изменений и без ошибок — показания можно записать в журнал прибора. */
  onStable: (solution: Solution, parts: Placed[]) => void;
  readOnly?: boolean;
  /** Подсказка демо-пути X № 4: что подсветить на следующем действии. */
  guide?: X4Guide | null;
};

const same = (a: End, b: End) => a.part === b.part && a.term === b.term;
let wireSeq = 0;

export function Bench({ lab, parts, wires, setParts, setWires, onStable, readOnly, guide }: Props) {
  const KIT = lab.kit;
  const tableRef = useRef<HTMLDivElement>(null);
  const trayRef = useRef<HTMLDivElement>(null);
  const [size, setSize] = useState({ w: 360, h: 480 });
  const [measured, setMeasured] = useState(false);
  const [drag, setDragState] = useState<Drag | null>(null);
  const dragRef = useRef<Drag | null>(null);
  const setDrag = (d: Drag | null) => {
    dragRef.current = d;
    setDragState(d);
  };
  const [pending, setPending] = useState<End | null>(null);
  const [selectedWire, setSelectedWire] = useState<string | null>(null);
  const [note, setNote] = useState<Finding | null>(null);
  const [loupe, setLoupe] = useState<Meter | null>(null);
  const [looked, setLooked] = useState(false);
  const { reduced } = useMotion();
  const [spark, setSpark] = useState<{ key: PartKind; n: number } | null>(null);
  const lastFinding = useRef<Finding | null>(null);

  // Искра на ключе гаснет сама; при «меньше движения» не показываем её вовсе.
  useEffect(() => {
    if (!spark) return;
    const t = window.setTimeout(() => setSpark(null), 560);
    return () => window.clearTimeout(t);
  }, [spark]);

  useLayoutEffect(() => {
    const el = tableRef.current;
    if (!el) return;
    const apply = () => {
      setSize({ w: el.clientWidth, h: el.clientHeight });
      setMeasured(true);
    };
    const ro = new ResizeObserver(apply);
    ro.observe(el);
    apply();
    return () => ro.disconnect();
  }, []);

  // Окошко с показаниями закрывается по Esc и по касанию вне него (кроме самих приборов: их касание переключает окошко).
  useEffect(() => {
    if (!loupe) return;
    const onDown = (ev: PointerEvent) => {
      const t = ev.target as Element | null;
      if (t?.closest?.('.readout-pop, [data-part="ammeter"], [data-part="voltmeter"]')) return;
      setLoupe(null);
    };
    const onKey = (ev: KeyboardEvent) => {
      if (ev.key === 'Escape') setLoupe(null);
    };
    window.addEventListener('pointerdown', onDown, true);
    window.addEventListener('keydown', onKey);
    return () => {
      window.removeEventListener('pointerdown', onDown, true);
      window.removeEventListener('keydown', onKey);
    };
  }, [loupe]);

  // Прибор убрали со стола — окошко закрываем.
  useEffect(() => {
    if (loupe && !parts.some((p) => p.id === loupe)) setLoupe(null);
  }, [loupe, parts]);

  const ammeterMax = lab.scales.ammeter?.max ?? 1;
  const voltmeterMax = lab.scales.voltmeter?.max ?? 1;
  const limits = useMemo(() => ({ ammeterMax, circuit: lab.circuit, labId: lab.id }), [ammeterMax, lab.circuit, lab.id]);
  const solution = useMemo(() => solve(parts, wires, lab.circuit), [parts, wires, lab.circuit]);
  const finding = useMemo(() => diagnose(parts, solution, limits), [parts, solution, limits]);
  const safe = (v: number | null | undefined) => (typeof v === 'number' && Number.isFinite(v) ? (Object.is(v, -0) ? 0 : v) : 0);
  const amps = safe(solution.ammeter);
  const volts = safe(solution.voltmeter);
  const pin = (a: number) => Math.max(-72, Math.min(72, a));
  // Стрелки двигаются CSS-переходом от прежнего угла к новому, без кадрового цикла в React.
  const angle = pin(needleAngle(amps, ammeterMax));
  const vAngle = pin(needleAngle(volts, voltmeterMax));
  const glow = lampLevel(solution.lampPower);
  const readable = (amps > 0.004 && amps <= ammeterMax) || (volts > 0.05 && volts <= voltmeterMax);
  const keyPart = parts.find((p) => p.id === 'key');

  useEffect(() => {
    if (finding && finding !== lastFinding.current) {
      setNote(finding);
      buzz([25, 40, 25]);
    }
    if (!finding && lastFinding.current) setNote(null);
    lastFinding.current = finding;
  }, [finding]);

  useEffect(() => {
    if (finding) return;
    const t = window.setTimeout(() => onStable(solution, parts), 600);
    return () => window.clearTimeout(t);
  }, [solution, parts, finding, onStable]);

  const clampPos = useCallback(
    (id: PartKind, x: number, y: number) => {
      const { w, h } = SIZE[id];
      return {
        x: Math.max(w / 2 + 4, Math.min(size.w - w / 2 - 4, x)),
        y: Math.max(h / 2 + 18, Math.min(size.h - h / 2 - 8, y)),
      };
    },
    [size],
  );

  // До реального замера стола части не трогаем: иначе при возврате на стол они
  // прижмутся к стартовому размеру 360×480 и соберутся в кучу в углу.
  useEffect(() => {
    if (!measured) return;
    setParts((ps) => ps.map((p) => ({ ...p, ...clampPos(p.id, p.x, p.y) })));
  }, [clampPos, measured, setParts]);

  const toTable = (cx: number, cy: number) => {
    const r = tableRef.current!.getBoundingClientRect();
    return { x: cx - r.left, y: cy - r.top };
  };
  const boxOf = (el: HTMLElement | null): Box | null => {
    if (!el) return null;
    const r = el.getBoundingClientRect();
    return { left: r.left, top: r.top, right: r.right, bottom: r.bottom };
  };
  const inTable = (cx: number, cy: number) => pointInBox(cx, cy, boxOf(tableRef.current));
  const overTray = (cx: number, cy: number) => {
    const tray = trayRef.current;
    return !!tray && !tray.hidden && pointOverTray(cx, cy, boxOf(tray));
  };

  const terminalPoint = useCallback(
    (e: End) => {
      const p = parts.find((q) => q.id === e.part);
      if (!p) return null;
      const [tx, ty] = TERMINAL_POS[e.part][e.term];
      return { x: p.x + tx, y: p.y + ty };
    },
    [parts],
  );

  const terminalAt = (x: number, y: number): End | null => {
    let best: End | null = null;
    let bestD = HIT;
    for (const p of parts) {
      for (const [term, [tx, ty]] of Object.entries(TERMINAL_POS[p.id])) {
        const d = Math.hypot(p.x + tx - x, p.y + ty - y);
        if (d < bestD) {
          bestD = d;
          best = { part: p.id, term };
        }
      }
    }
    return best;
  };

  const connect = (a: End, b: End) => {
    if (same(a, b)) return;
    setWires((ws) => {
      if (ws.some((w) => (same(w.a, a) && same(w.b, b)) || (same(w.a, b) && same(w.b, a)))) return ws;
      wireSeq += 1;
      return [...ws, { id: `w${Date.now()}-${wireSeq}`, a, b }];
    });
    buzz(12);
  };

  const place = (id: PartKind, x: number, y: number) => {
    setParts((ps) =>
      ps.some((p) => p.id === id)
        ? ps
        : [...ps, { id, ...clampPos(id, x, y), closed: id === 'key' ? false : undefined, pos: id === 'rheostat' ? 1 : undefined }],
    );
    buzz(8);
  };

  const removePart = (id: PartKind) => {
    setParts((ps) => ps.filter((p) => p.id !== id));
    setWires((ws) => ws.filter((w) => w.a.part !== id && w.b.part !== id));
    setPending((e) => (e?.part === id ? null : e));
    buzz(8);
  };

  useEffect(() => {
    if (!drag) return;
    const move = (ev: PointerEvent) => {
      const d = dragRef.current;
      if (!d) return;
      const moved = d.moved || Math.hypot(ev.clientX - d.sx, ev.clientY - d.sy) > 6;
      if (d.kind === 'part') {
        const t = toTable(ev.clientX, ev.clientY);
        const pos = clampPos(d.id, t.x - d.ox, t.y - d.oy);
        const tray = overTray(ev.clientX, ev.clientY);
        if (moved) {
          setParts((ps) => ps.map((p) => (p.id === d.id ? { ...p, ...pos } : p)));
          setLoupe(null);
        }
        setDrag({ ...d, moved, overTray: tray && moved });
      } else if (d.kind === 'tray') {
        setDrag({ ...d, cx: ev.clientX, cy: ev.clientY, moved });
      } else if (d.kind === 'slider') {
        const t = toTable(ev.clientX, ev.clientY);
        setParts((ps) =>
          ps.map((p) =>
            p.id === 'rheostat' ? { ...p, pos: Math.max(RHEOSTAT_MIN_POS, Math.min(1, (t.x - p.x - SLIDER.x0) / (SLIDER.x1 - SLIDER.x0))) } : p,
          ),
        );
        setDrag({ ...d, moved });
      } else {
        const t = toTable(ev.clientX, ev.clientY);
        setDrag({ ...d, x: t.x, y: t.y, moved });
      }
    };
    const up = (ev: PointerEvent) => {
      const d = dragRef.current;
      setDrag(null);
      if (!d) return;
      if (d.kind === 'part') {
        if (d.moved && d.overTray) removePart(d.id);
        else if (!d.moved) {
          if (d.id === 'key') {
            const willClose = !parts.find((p) => p.id === 'key')?.closed;
            setParts((ps) => ps.map((p) => (p.id === 'key' ? { ...p, closed: !p.closed } : p)));
            buzz(15);
            const calm = typeof window.matchMedia === 'function' && window.matchMedia('(prefers-reduced-motion: reduce)').matches;
            if (willClose && !calm) setSpark({ key: d.id, n: Date.now() });
          } else if (d.id === 'ammeter' || d.id === 'voltmeter') {
            const meter: Meter = d.id;
            setLoupe((cur) => (cur === meter ? null : meter));
            setLooked(true);
          }
        }
      } else if (d.kind === 'slider') {
        if (d.moved) buzz(6);
      } else if (d.kind === 'tray') {
        if (!d.moved) {
          const spot = lab.spots[d.id];
          place(d.id, spot ? spot[0] * size.w : size.w / 2, spot ? spot[1] * size.h : size.h / 2);
        } else if (inTable(ev.clientX, ev.clientY)) {
          const t = toTable(ev.clientX, ev.clientY);
          place(d.id, t.x, t.y);
        }
      } else {
        const t = toTable(ev.clientX, ev.clientY);
        const target = terminalAt(t.x, t.y);
        if (d.moved) {
          if (target && !same(target, d.from)) connect(d.from, target);
          setPending(null);
        } else if (pending && !same(pending, d.from)) {
          connect(pending, d.from);
          setPending(null);
        } else {
          setPending(pending && same(pending, d.from) ? null : d.from);
        }
      }
    };
    window.addEventListener('pointermove', move);
    window.addEventListener('pointerup', up);
    window.addEventListener('pointercancel', up);
    return () => {
      window.removeEventListener('pointermove', move);
      window.removeEventListener('pointerup', up);
      window.removeEventListener('pointercancel', up);
    };
    // Слушатели живут, пока идёт перетаскивание; актуальное состояние — в dragRef.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [drag !== null, pending, parts, size]);

  const startPart = (id: PartKind) => (e: RPointerEvent) => {
    e.stopPropagation();
    e.preventDefault();
    if ((e.target as Element).closest('[data-slider]')) {
      setSelectedWire(null);
      setDrag({ kind: 'slider', sx: e.clientX, sy: e.clientY, moved: false });
      return;
    }
    const p = parts.find((q) => q.id === id)!;
    const t = toTable(e.clientX, e.clientY);
    setSelectedWire(null);
    setDrag({ kind: 'part', id, ox: t.x - p.x, oy: t.y - p.y, sx: e.clientX, sy: e.clientY, moved: false, overTray: false });
  };

  const startTerminal = (end: End) => (e: RPointerEvent) => {
    e.stopPropagation();
    e.preventDefault();
    const t = toTable(e.clientX, e.clientY);
    setSelectedWire(null);
    setDrag({ kind: 'wire', from: end, x: t.x, y: t.y, sx: e.clientX, sy: e.clientY, moved: false });
  };

  const startTray = (id: PartKind) => (e: RPointerEvent) => {
    if (parts.some((p) => p.id === id)) return;
    e.stopPropagation();
    e.preventDefault();
    setDrag({ kind: 'tray', id, cx: e.clientX, cy: e.clientY, sx: e.clientX, sy: e.clientY, moved: false });
  };

  const wirePath = (a: { x: number; y: number }, b: { x: number; y: number }) => {
    const dist = Math.hypot(b.x - a.x, b.y - a.y);
    const sag = 14 + dist * 0.2;
    const cx = (a.x + b.x) / 2;
    const cy = (a.y + b.y) / 2 + sag;
    return { d: `M${a.x} ${a.y} Q${cx} ${cy} ${b.x} ${b.y}`, mid: { x: (a.x + 2 * cx + b.x) / 4, y: (a.y + 2 * cy + b.y) / 4 } };
  };

  const selected = wires.find((w) => w.id === selectedWire);
  const selectedMid = selected && terminalPoint(selected.a) && terminalPoint(selected.b) ? wirePath(terminalPoint(selected.a)!, terminalPoint(selected.b)!).mid : null;
  const focus = guide?.focus ?? null;
  const focusEnds = focus?.kind === 'terminals' ? focus.ends : null;
  const focusA = focusEnds ? terminalPoint(focusEnds[0]) : null;
  const focusB = focusEnds ? terminalPoint(focusEnds[1]) : null;

  // Окошко показаний: рядом с прибором, целиком на столе, не закрывает сам прибор.
  const popover = (() => {
    const anchorPart = loupe ? parts.find((p) => p.id === loupe) : undefined;
    if (!loupe || !anchorPart || !measured) return null;
    const rect = (p: Placed, pad = 0): Rect => ({ x: p.x - SIZE[p.id].w / 2 - pad, y: p.y - SIZE[p.id].h / 2 - pad, w: SIZE[p.id].w + 2 * pad, h: SIZE[p.id].h + 2 * pad });
    const sizes = readoutSizes(size.w);
    const placement = placeReadout(
      rect(anchorPart, 4),
      sizes,
      size,
      parts.filter((p) => p.id !== loupe).map((p) => rect(p)),
    );
    return { placement, scaleH: scaleHeight(placement.w) };
  })();

  let coach: string | null = null;
  const missing = KIT.filter((id) => !parts.some((p) => p.id === id));
  if (drag?.kind === 'part' && drag.moved) coach = drag.overTray ? 'Отпусти — вернётся в комплект' : null;
  else if (pending) coach = 'Коснись второй клеммы';
  else if (parts.length === 0) coach = 'Возьми приборы из комплекта: нажми на прибор или перетащи его на стол';
  else if (missing.length > 0 && !drag) coach = `Добавь на стол: ${missing.map((id) => NAMES[id]).join(', ')}`;
  else if (wires.length === 0 && parts.length >= 2 && !drag) coach = 'Соедини клеммы: коснись одной клеммы, затем второй';
  else if (!looked && readable && !note) coach = 'Коснись прибора, чтобы рассмотреть шкалу';

  const placedCount = parts.length;

  useEffect(() => {
    if (readOnly) return;
    reportLive({ coach, fault: finding ? explain(finding, parts, limits).title : null });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [coach, finding, readOnly]);
  useEffect(() => () => reportLive({ coach: null, fault: null }), []);

  return (
    <>
      <div
        className={`table-wrap${readOnly ? ' read-only' : ''}`}
        ref={tableRef}
        onPointerDown={() => {
          setSelectedWire(null);
          setPending(null);
        }}
        data-testid="table"
      >
        <svg width={size.w} height={size.h} viewBox={`0 0 ${size.w} ${size.h}`}>
          <defs>
            <radialGradient id="lamp-glow">
              <stop offset="0%" stopColor="#FFD666" stopOpacity="0.9" />
              <stop offset="45%" stopColor="#FFD666" stopOpacity="0.35" />
              <stop offset="100%" stopColor="#FFD666" stopOpacity="0" />
            </radialGradient>
          </defs>

          <g>
            {wires.map((w) => {
              const a = terminalPoint(w.a);
              const b = terminalPoint(w.b);
              if (!a || !b) return null;
              return (
                <path
                  key={w.id}
                  data-wire-hit={`${w.a.part}:${w.a.term}|${w.b.part}:${w.b.term}`}
                  d={wirePath(a, b).d}
                  fill="none"
                  stroke="transparent"
                  strokeWidth={22}
                  onPointerDown={(e) => {
                    e.stopPropagation();
                    setPending(null);
                    setSelectedWire(selectedWire === w.id ? null : w.id);
                  }}
                />
              );
            })}
          </g>

          {parts.map((p) => {
            const dragging = drag?.kind === 'part' && drag.id === p.id && drag.moved;
            const focused = focus?.kind === 'part' && focus.part === p.id;
            const { w, h } = SIZE[p.id];
            return (
              <g
                key={p.id}
                className={`part${dragging ? ' dragging' : ''}`}
                data-part={p.id}
                transform={`translate(${p.x} ${p.y})`}
                opacity={drag?.kind === 'part' && drag.id === p.id && drag.overTray ? 0.45 : 1}
                onPointerDown={startPart(p.id)}
              >
                {focused && (
                  <rect
                    className="part-focus"
                    x={-w / 2 - 8}
                    y={-h / 2 - 8}
                    width={w + 16}
                    height={h + 16}
                    rx={20}
                    fill="none"
                    stroke="#FF5B3A"
                    strokeWidth={2.5}
                    strokeDasharray="6 5"
                  />
                )}
                <g className="part-inner">
                  {p.id === 'source' && <SourceBody label={lab.sourceLabel} />}
                  {p.id === 'lamp' && <LampBody glow={glow} />}
                  {p.id === 'key' && <KeyBody closed={!!p.closed} />}
                  {p.id === 'ammeter' && <MeterBody angle={angle} letter="A" />}
                  {p.id === 'voltmeter' && <MeterBody angle={vAngle} letter="V" />}
                  {p.id === 'rheostat' && <RheostatBody pos={p.pos ?? 1} focus={focus?.kind === 'slider'} />}
                  {p.id === 'resistor' && <ResistorBody bands={['br', 'bk', 'bk', 'gd', 'gy']} />}
                  {p.id === 'r1' && <ResistorBody tag="R₁" bands={['yl', 'rd', 'bk', 'gd', 'gy']} />}
                  {p.id === 'r2' && <ResistorBody tag="R₂" bands={['yl', 'bl', 'bk', 'gd', 'gy']} />}
                  {p.id === 'junctionA' && <JunctionBody letter="A" />}
                  {p.id === 'junctionB' && <JunctionBody letter="B" />}
                </g>
              </g>
            );
          })}

          {wires.map((w) => {
            const a = terminalPoint(w.a);
            const b = terminalPoint(w.b);
            if (!a || !b) return null;
            const { d } = wirePath(a, b);
            const i = solution.wires.get(w.id) ?? 0;
            const flow = wireFlow(i);
            const isSel = w.id === selectedWire;
            const flowStyle = {
              animationDirection: flow.direction,
              animationDuration: `${flow.duration.toFixed(2)}s`,
              color: flow.color,
              '--flow-w': `${flow.width.toFixed(1)}px`,
              '--flow-op': `${flow.opacity.toFixed(2)}`,
            } as CSSProperties;
            const glowColor = isSel ? '#FF5B3A' : flow.flowing ? flow.color : '#6f9dff';
            const glowWidth = flow.flowing ? Math.max(11, flow.width * 2.8) : 10;
            return (
              <g key={w.id} data-wire={`${w.a.part}:${w.a.term}|${w.b.part}:${w.b.term}`}>
                <path
                  d={d}
                  fill="none"
                  stroke={glowColor}
                  strokeOpacity={isSel ? 0.32 : flow.flowing ? 0.22 : 0.14}
                  strokeWidth={glowWidth}
                  strokeLinecap="round"
                  className="wire-glow"
                  pointerEvents="none"
                />
                <path
                  className="wire-base wire-line"
                  pathLength={1}
                  d={d}
                  fill="none"
                  stroke={isSel ? '#FF5B3A' : '#3A3732'}
                  strokeWidth={isSel ? 6 : 4.5}
                  strokeLinecap="round"
                  pointerEvents="none"
                />
                {flow.flowing && (
                  <path
                    d={d}
                    fill="none"
                    stroke={flow.color}
                    strokeWidth={2.4}
                    strokeLinecap="round"
                    className="wire-flow"
                    pointerEvents="none"
                    style={flowStyle}
                  />
                )}
              </g>
            );
          })}

          {focusA && focusB && (
            <path
              className="wire-guide"
              d={wirePath(focusA, focusB).d}
              fill="none"
              stroke="#FF5B3A"
              strokeWidth={2.5}
              strokeLinecap="round"
              strokeDasharray="5 7"
              opacity={0.55}
            />
          )}

          {spark && (() => {
            const kp = parts.find((p) => p.id === spark.key);
            if (!kp) return null;
            return (
              <g key={spark.n} transform={`translate(${kp.x} ${kp.y + 8})`} aria-hidden pointerEvents="none">
                <g className="spark-burst">
                  <circle r={9} className="spark-core" />
                  {Array.from({ length: 8 }, (_, k) => {
                    const a = (k * Math.PI) / 4;
                    return <line key={k} className="spark-ray" x1={Math.cos(a) * 10} y1={Math.sin(a) * 10} x2={Math.cos(a) * 30} y2={Math.sin(a) * 30} />;
                  })}
                </g>
              </g>
            );
          })()}

          {drag?.kind === 'wire' && drag.moved && terminalPoint(drag.from) && (
            <path
              d={wirePath(terminalPoint(drag.from)!, { x: drag.x, y: drag.y }).d}
              fill="none"
              stroke="#FF5B3A"
              strokeWidth={4.5}
              strokeLinecap="round"
              strokeDasharray="1 9"
              pointerEvents="none"
            />
          )}

          {parts.map((p) =>
            Object.entries(TERMINAL_POS[p.id]).map(([term, [tx, ty]]) => {
              const end = { part: p.id, term };
              const isPending = pending && same(pending, end);
              const hot = drag?.kind === 'wire' && drag.moved && !same(drag.from, end) && Math.hypot(p.x + tx - drag.x, p.y + ty - drag.y) < HIT;
              const isNext = !!focusEnds && focusEnds.some((e) => same(e, end));
              return (
                <g
                  key={`${p.id}:${term}`}
                  className={`terminal${isNext ? ' next' : ''}`}
                  data-terminal={`${p.id}:${term}`}
                  transform={`translate(${p.x + tx} ${p.y + ty})`}
                  onPointerDown={startTerminal(end)}
                >
                  <circle r={HIT - 6} fill="transparent" />
                  {isNext && <circle className="terminal-next-ring" r={18} fill="none" stroke="#FF5B3A" strokeWidth={2.5} strokeDasharray="4 4" />}
                  {(isPending || hot) && <circle r={17} fill="none" stroke="#FF5B3A" strokeWidth={3} />}
                  <Post label={term === '+' ? '+' : term === '-' ? '−' : undefined} color={term === '+' ? '#E5484D' : '#2F6BFF'} />
                </g>
              );
            }),
          )}
        </svg>

        {selected && selectedMid && (
          <div className="wire-chip" style={{ left: selectedMid.x, top: selectedMid.y }}>
            <button
              className="btn small ghost"
              onPointerDown={(e) => e.stopPropagation()}
              onClick={() => {
                setWires((ws) => ws.filter((w) => w.id !== selected.id));
                setSelectedWire(null);
                buzz(8);
              }}
            >
              <Icon name="cut" size={16} /> Убрать провод
            </button>
          </div>
        )}

        {popover && loupe && lab.scales[loupe] && (
          <ReadoutPopover
            title={loupe === 'voltmeter' ? 'Вольтметр' : 'Амперметр'}
            placement={popover.placement}
            scaleH={popover.scaleH}
            angle={loupe === 'voltmeter' ? vAngle : angle}
            scale={lab.scales[loupe]!}
            onClose={() => setLoupe(null)}
            reduced={reduced}
          />
        )}
      </div>

      <div className={`dock${readOnly ? ' read-only' : ''}${KIT.length === 5 ? ' five' : ''}`}>
      {note && (
        <div className="note" role="alert">
          <div className="note-head">
            <span className="note-badge">
              <Icon name="spark" size={14} />
            </span>
            <h4>{explain(note, parts, limits).title}</h4>
            <button className="btn small" onClick={() => setNote(null)}>
              Понятно
            </button>
          </div>
          <p>{explain(note, parts, limits).body}</p>
        </div>
      )}

      <div className={`tray${drag?.kind === 'part' && drag.overTray ? ' drop' : ''}`} ref={trayRef} hidden={!!note}>
        <div className="tray-head">
          <span>Комплект</span>
          <span>
            {placedCount} из {KIT.length} на столе
          </span>
        </div>
        <div className={`tray-items${KIT.length > 5 ? ' many' : ''}${KIT.length === 5 ? ' five' : ''}`}>
          {KIT.map((id) => {
            const used = parts.some((p) => p.id === id);
            const isNext = focus?.kind === 'tray' && focus.part === id;
            return (
              <div
                key={id}
                className={`tray-item${used ? ' used' : ''}${isNext ? ' next' : ''}`}
                data-tray={id}
                role="button"
                aria-label={used ? `${NAMES[id]} на столе` : `Поставить: ${NAMES[id]}`}
                onPointerDown={startTray(id)}
              >
                {!used && <PartIcon kind={id} scale={Math.min(0.4, 50 / (SIZE[id].w + 26))} />}
                {used ? <Icon name="check" size={18} /> : null}
                <span>{NAMES[id]}</span>
              </div>
            );
          })}
        </div>
      </div>
      </div>

      {drag?.kind === 'tray' && drag.moved && typeof document !== 'undefined'
        ? createPortal(
            <div className="drag-ghost" style={{ left: drag.cx, top: drag.cy }}>
              <PartIcon kind={drag.id} scale={1} />
            </div>,
            document.body,
          )
        : null}

      {keyPart && <span className="visually-hidden">{keyPart.closed ? 'Ключ замкнут' : 'Ключ разомкнут'}</span>}
    </>
  );
}
