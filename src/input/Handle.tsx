import type { KeyboardEvent, PointerEvent, ReactNode } from 'react';
import { clamp, quantize } from './drag';

type Props = {
  /** Центр зоны касания в координатах svg. */
  x: number;
  y: number;
  label: string;
  value: number;
  min: number;
  max: number;
  step: number;
  /** Шаг со стрелкой и Shift. */
  fine?: number;
  /** Текст для экранного диктора вместо числа. */
  valueText?: string;
  onChange: (v: number) => void;
  onPointerDown?: (e: PointerEvent) => void;
  /** Радиус невидимой зоны касания в единицах svg (не меньше 22 — это 44 px при масштабе 1). */
  hit?: number;
  disabled?: boolean;
  children?: ReactNode;
};

/**
 * Ручка на сцене: большая невидимая зона касания, фокус с клавиатуры, стрелки (Shift — мелкий шаг),
 * Home/End. Само перетаскивание — через onPointerDown (useDrag).
 */
export function Handle({ x, y, label, value, min, max, step, fine, valueText, onChange, onPointerDown, hit = 24, disabled, children }: Props) {
  const key = (e: KeyboardEvent) => {
    const s = e.shiftKey ? (fine ?? step / 10) : step;
    let v: number | null = null;
    if (e.key === 'ArrowRight' || e.key === 'ArrowUp') v = value + s;
    else if (e.key === 'ArrowLeft' || e.key === 'ArrowDown') v = value - s;
    else if (e.key === 'PageUp') v = value + step * 5;
    else if (e.key === 'PageDown') v = value - step * 5;
    else if (e.key === 'Home') v = min;
    else if (e.key === 'End') v = max;
    if (v === null) return;
    e.preventDefault();
    onChange(clamp(quantize(v, s, min), min, max));
  };
  return (
    <g
      className="handle"
      role="slider"
      tabIndex={disabled ? -1 : 0}
      aria-label={label}
      aria-valuemin={min}
      aria-valuemax={max}
      aria-valuenow={value}
      aria-valuetext={valueText}
      aria-disabled={disabled || undefined}
      onKeyDown={disabled ? undefined : key}
      onPointerDown={disabled ? undefined : onPointerDown}
      style={{ touchAction: 'none', cursor: disabled ? 'default' : 'grab' }}
    >
      {children}
      <circle className="handle-ring" cx={x} cy={y} r={hit - 4} fill="none" />
      <circle cx={x} cy={y} r={hit} fill="transparent" />
    </g>
  );
}
