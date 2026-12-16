import { LAMP_R, SOURCE_EMF } from '../circuit/solver';

/**
 * Значения для коротких объясняющих анимаций стола.
 * Скорость точек тока задаётся силой тока, направление — знаком из решателя.
 * Период узора в CSS (`stroke-dasharray: 0.1 13.9`, `stroke-dashoffset: -14`)
 * равен 14 px; за одну длительность анимации узор сдвигается ровно на период.
 */
export const FLOW_PERIOD_PX = 14;
export const FLOW_MIN_CURRENT = 0.002;

export type WireFlowStyle = {
  flowing: boolean;
  /** normal — от конца a к концу b, reverse — от b к a. */
  direction: 'normal' | 'reverse';
  /** Секунд на один период 14 px. */
  duration: number;
  width: number;
  opacity: number;
  color: string;
};

export function wireFlow(current: number): WireFlowStyle {
  const mag = Math.abs(current);
  if (!Number.isFinite(mag) || mag <= FLOW_MIN_CURRENT) {
    return { flowing: false, direction: 'normal', duration: 0, width: 0, opacity: 0, color: '#7FA8FF' };
  }
  return {
    flowing: true,
    direction: current > 0 ? 'normal' : 'reverse',
    duration: Math.max(0.1, Math.min(0.6, 0.06 / mag)),
    width: 4.6 + Math.min(2.8, mag * 3),
    opacity: Math.max(0.55, Math.min(1, 0.5 + mag * 1.8)),
    color: mag > 1 ? '#FF5B3A' : '#7FA8FF',
  };
}

/** Яркость лампы 0…1 для плавного включения/выключения (CSS transition). */
export function lampLevel(power: number): number {
  const full = (SOURCE_EMF * SOURCE_EMF) / LAMP_R;
  if (!Number.isFinite(power) || power <= 0 || full <= 0) return 0;
  return Math.max(0, Math.min(1, power / full));
}
