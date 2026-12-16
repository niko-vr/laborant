import { useEffect, useRef, useState } from 'react';
import {
  BAR_H,
  LOOP,
  circuitValues,
  currentDot,
  currentFor,
  fmt,
  resistanceMax,
  stepAt,
  vectorArrow,
  voltageBarFraction,
  type CircuitValues,
  type VideoScene,
  type VideoVector,
} from './videoScene';

export function CurrentDot({ x, y }: { x: number; y: number }) {
  return <circle data-part="current-dot" cx={x} cy={y} r={7} fill="#2f6bff" stroke="#fff" strokeWidth={2} />;
}

export function VoltageBar({ voltage }: { voltage: number }) {
  const h = voltageBarFraction(voltage) * BAR_H;
  return (
    <g data-part="voltage-bar">
      <rect x={332} y={LOOP.y1} width={18} height={BAR_H} rx={5} fill="var(--line)" />
      <rect x={332} y={LOOP.y1 + BAR_H - h} width={18} height={h} rx={5} fill="#2f6bff" />
      <text x={341} y={LOOP.y1 - 8} textAnchor="middle" className="mv-label">
        U
      </text>
    </g>
  );
}

export function ResistorSlider({
  value,
  max,
  onChange,
}: {
  value: number;
  max: number;
  onChange: (next: number) => void;
}) {
  return (
    <label className="mv-slider" data-part="resistor-slider">
      <span>Сопротивление R</span>
      <input
        type="range"
        min={1}
        max={max}
        step={1}
        value={Math.round(Math.min(max, Math.max(1, value)))}
        onChange={(e) => onChange(Number(e.target.value))}
        aria-label="Сопротивление"
      />
      <b>{fmt(value, 1)} Ом</b>
    </label>
  );
}

export function VectorArrows({ vectors }: { vectors: VideoVector[] }) {
  return (
    <g data-part="vector-arrows">
      {vectors.slice(0, 4).map((v, i) => {
        const a = vectorArrow(v, i);
        return (
          <g key={`${v.label}-${i}`}>
            <line x1={a.x0} y1={a.y0} x2={a.x1} y2={a.y1} stroke="var(--spark)" strokeWidth={2.5} strokeLinecap="round" />
            <polygon points={`${a.x1},${a.y1} ${a.ax0},${a.ay0} ${a.ax1},${a.ay1}`} fill="var(--spark)" />
            <text x={a.labelX} y={a.labelY} className="mv-label">
              {v.label}
            </text>
          </g>
        );
      })}
    </g>
  );
}

/**
 * Проигрыватель проверенного сценария: рисует только поля VideoScene.
 * Точка тока, столбик напряжения, ползунок сопротивления и стрелки векторов.
 */
export function VideoScenePlayer({ scene }: { scene: VideoScene }) {
  const total = scene.duration;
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

  const frame = stepAt(scene, time);
  const step = frame.step;
  const mix = Math.min(1, frame.progress / 0.7);
  const circuitSteps = scene.steps.map(circuitValues);
  const fallbackCircuit = circuitSteps.find((v): v is CircuitValues => v !== null) ?? null;
  const curCircuit = circuitSteps[frame.index] ?? fallbackCircuit;
  const prevCircuit = circuitSteps[Math.max(0, frame.index - 1)] ?? curCircuit;
  const circuit = fallbackCircuit !== null && curCircuit !== null && prevCircuit !== null;
  const base: CircuitValues = circuit
    ? {
        U: prevCircuit.U + (curCircuit.U - prevCircuit.U) * mix,
        R: prevCircuit.R + (curCircuit.R - prevCircuit.R) * mix,
        I: 0,
      }
    : { U: 4.5, R: 10, I: 0.45 };
  const U = manualR !== null && curCircuit ? curCircuit.U : base.U;
  const R = manualR ?? base.R;
  const I = circuit && R > 0 ? currentFor(U, R) : base.I;
  const dot = currentDot(time, I);
  const ended = !playing && time >= total - 0.01;

  useEffect(() => {
    setManualR(null);
  }, [frame.index]);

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

  const maxR = resistanceMax(curCircuit?.R ?? 10);

  return (
    <div className="mv-scene" data-testid="mentor-video-player">
      <div className="mv-head">
        <b>{scene.title}</b>
        <span>
          {frame.index + 1} / {scene.steps.length}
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
            <CurrentDot x={dot.x} y={dot.y} />
            <VoltageBar voltage={U} />
            <VectorArrows vectors={step.vectors} />
          </>
        ) : (
          <>
            {step.numbers.map((n, i) => (
              <text key={`${n.label}-${i}`} x={28} y={54 + i * 28} className="mv-label">
                {n.label} = {fmt(n.value)} {n.unit}
              </text>
            ))}
            <VectorArrows vectors={step.vectors} />
          </>
        )}
      </svg>
      {circuit && <ResistorSlider value={R} max={maxR} onChange={setManualR} />}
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
