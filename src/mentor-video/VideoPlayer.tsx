import { useEffect, useRef, useState } from 'react';
import { circuitValues, type CircuitValues, type VideoScene, type VideoStep } from './types';

const LOOP = { x1: 40, x2: 280, y1: 60, y2: 150 };
const BAR_H = 84;
const BAR_MAX = 10;

/** Числа с запятой, без хвостовых нулей: 0.225 → «0,225», 4.5 → «4,5». */
export function fmt(v: number, digits = 3) {
  const s = Math.abs(v).toFixed(digits).replace(/0+$/, '').replace(/\.$/, '');
  return `${v < 0 ? '−' : ''}${s.replace('.', ',')}`;
}

function pointOnLoop(frac: number) {
  const w = LOOP.x2 - LOOP.x1;
  const h = LOOP.y2 - LOOP.y1;
  const len = 2 * (w + h);
  let d = (((frac % 1) + 1) % 1) * len;
  if (d < w) return { x: LOOP.x1 + d, y: LOOP.y1 };
  d -= w;
  if (d < h) return { x: LOOP.x2, y: LOOP.y1 + d };
  d -= h;
  if (d < w) return { x: LOOP.x2 - d, y: LOOP.y2 };
  d -= w;
  return { x: LOOP.x1, y: LOOP.y2 - d };
}

function VectorArrows({ step }: { step: VideoStep }) {
  return (
    <>
      {step.vectors.slice(0, 4).map((v, i) => {
        const len = Math.hypot(v.x, v.y) || 1;
        const scale = 26 / Math.max(1, len);
        const x0 = 30 + i * 78;
        const y0 = 196;
        const x1 = x0 + v.x * scale;
        const y1 = y0 - v.y * scale;
        const ang = Math.atan2(y1 - y0, x1 - x0);
        const ax = (a: number) => x1 - 8 * Math.cos(ang + a);
        const ay = (a: number) => y1 - 8 * Math.sin(ang + a);
        return (
          <g key={`${v.label}-${i}`}>
            <line x1={x0} y1={y0} x2={x1} y2={y1} stroke="var(--spark)" strokeWidth={2.5} strokeLinecap="round" />
            <polygon
              points={`${x1},${y1} ${ax(0.45)},${ay(0.45)} ${ax(-0.45)},${ay(-0.45)}`}
              fill="var(--spark)"
            />
            <text x={x0} y={208} className="mv-label">
              {v.label}
            </text>
          </g>
        );
      })}
    </>
  );
}

/** Небольшая SVG-анимация: бегущая точка тока, столбик напряжения и число тока, которое меняется с R. */
export function VideoPlayer({ scene }: { scene: VideoScene }) {
  const total = scene.steps.reduce((sum, s) => sum + s.duration, 0) || scene.duration;
  const [time, setTime] = useState(0);
  const timeRef = useRef(0);
  const [playing, setPlaying] = useState(false);
  const [manualR, setManualR] = useState<number | null>(null);

  useEffect(() => {
    timeRef.current = 0;
    setTime(0);
    setPlaying(false);
    setManualR(null);
  }, [scene]);

  useEffect(() => {
    if (!playing) return;
    let raf = 0;
    let last = performance.now();
    const tick = (now: number) => {
      const dt = Math.min(0.1, (now - last) / 1000);
      last = now;
      const next = timeRef.current + dt;
      if (next >= total) {
        timeRef.current = total;
        setTime(total);
        setPlaying(false);
        return;
      }
      timeRef.current = next;
      setTime(next);
      raf = requestAnimationFrame(tick);
    };
    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
  }, [playing, total]);

  let idx = scene.steps.length - 1;
  let acc = 0;
  let inStep = 0;
  for (let i = 0; i < scene.steps.length; i++) {
    const d = scene.steps[i].duration;
    if (time < acc + d) {
      idx = i;
      inStep = time - acc;
      break;
    }
    acc += d;
  }
  const step = scene.steps[idx];
  const progress = step.duration > 0 ? Math.min(1, inStep / step.duration) : 1;
  const mix = Math.min(1, progress / 0.7);
  const circuitSteps = scene.steps.map(circuitValues);
  const fallbackCircuit = circuitSteps.find((v): v is CircuitValues => v !== null) ?? null;
  const curCircuit = circuitSteps[idx] ?? fallbackCircuit;
  const prevCircuit = circuitSteps[Math.max(0, idx - 1)] ?? curCircuit;
  const circuit = fallbackCircuit !== null && curCircuit !== null && prevCircuit !== null;
  const base: CircuitValues = circuit
    ? { U: prevCircuit.U + (curCircuit.U - prevCircuit.U) * mix, R: prevCircuit.R + (curCircuit.R - prevCircuit.R) * mix, I: 0 }
    : { U: 4.5, R: 10, I: 0.45 };
  const U = manualR !== null && curCircuit ? curCircuit.U : base.U;
  const R = manualR ?? base.R;
  const I = circuit && R > 0 ? U / R : base.I;
  const phase = (time * (0.05 + Math.max(0, I) * 0.45)) % 1;
  const dot = pointOnLoop(phase);
  const barH = Math.min(1, Math.max(0, U / BAR_MAX)) * BAR_H;
  const ended = !playing && time >= total - 0.01;

  useEffect(() => {
    setManualR(null);
  }, [idx]);

  const toggle = () => {
    if (playing) {
      setPlaying(false);
      return;
    }
    if (timeRef.current >= total - 0.001) {
      timeRef.current = 0;
      setTime(0);
    }
    setPlaying(true);
  };

  const maxR = Math.max(40, Math.ceil((curCircuit?.R ?? 10) * 2));

  return (
    <div className="mv-scene" data-testid="mentor-video-player">
      <div className="mv-head">
        <b>{scene.title}</b>
        <span>
          {idx + 1} / {scene.steps.length}
        </span>
      </div>
      <svg className="mv-svg" viewBox="0 0 400 212" role="img" aria-label={`Анимация: ${scene.title}`}>
        {circuit ? (
          <>
            <path
              d={`M${LOOP.x1} ${LOOP.y1} H${LOOP.x2} V${LOOP.y2} H${LOOP.x1} Z`}
              fill="none"
              stroke="var(--ink)"
              strokeWidth={3}
              strokeLinejoin="round"
            />
            <rect x={124} y={LOOP.y1 - 14} width={72} height={28} rx={6} fill="var(--card)" stroke="var(--ink)" strokeWidth={3} />
            <text x={160} y={LOOP.y1 + 5} textAnchor="middle" className="mv-label">
              R
            </text>
            <circle cx={LOOP.x1} cy={(LOOP.y1 + LOOP.y2) / 2} r={16} fill="var(--card)" stroke="var(--ink)" strokeWidth={3} />
            <text x={LOOP.x1} y={(LOOP.y1 + LOOP.y2) / 2 + 5} textAnchor="middle" className="mv-label">
              U
            </text>
            <circle cx={dot.x} cy={dot.y} r={7} fill="#2f6bff" stroke="#fff" strokeWidth={2} />
            <rect x={332} y={LOOP.y1} width={18} height={BAR_H} rx={5} fill="var(--line)" />
            <rect x={332} y={LOOP.y1 + BAR_H - barH} width={18} height={barH} rx={5} fill="#2f6bff" />
            <text x={341} y={LOOP.y1 - 8} textAnchor="middle" className="mv-label">
              U
            </text>
            <VectorArrows step={step} />
          </>
        ) : (
          <>
            {step.numbers.map((n, i) => (
              <text key={`${n.label}-${i}`} x={28} y={54 + i * 28} className="mv-label">
                {n.label} = {fmt(n.value)} {n.unit}
              </text>
            ))}
            <VectorArrows step={step} />
          </>
        )}
      </svg>
      {circuit && (
        <label className="mv-slider">
          <span>Сопротивление R</span>
          <input
            type="range"
            min={1}
            max={maxR}
            step={1}
            value={Math.round(R)}
            onChange={(e) => setManualR(Number(e.target.value))}
            aria-label="Сопротивление"
          />
          <b>{fmt(R, 1)} Ом</b>
        </label>
      )}
      <div className="mv-readout">
        {circuit ? (
          <>
            <span>
              I = <b>{fmt(I)}</b> А
            </span>
            <span>
              U = <b>{fmt(U)}</b> В
            </span>
            <span>
              R = <b>{fmt(R)}</b> Ом
            </span>
          </>
        ) : (
          step.numbers.map((n, i) => (
            <span key={`${n.label}-${i}`}>
              {n.label} = <b>{fmt(n.value)}</b> {n.unit}
            </span>
          ))
        )}
      </div>
      <div className="mv-controls">
        <button type="button" className="mv-play" onClick={toggle} aria-label={playing ? 'Пауза' : ended ? 'Ещё раз' : 'Играть'}>
          {playing ? 'Пауза' : ended ? 'Ещё раз' : 'Играть'}
        </button>
        <span className="mv-time">
          {fmt(Math.min(time, total), 1)} с из {fmt(total, 1)} с
        </span>
      </div>
      <div className="mv-caption" aria-live="polite">
        {step.text && <p>{step.text}</p>}
        {step.formula && <code>{step.formula}</code>}
      </div>
    </div>
  );
}
