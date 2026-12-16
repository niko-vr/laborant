/**
 * VII-5. Плотность по массе (весы с разновесами) и объёму (мензурка).
 * Объём тела 20 см³. Алюминий 2,70 → 54 г, железо 7,80 → 156 г, медь 8,90 → 178 г.
 * Пока коромысло не в равновесии, массу не снимают.
 */

import { MENZURKA } from './volume.physics';

export type Material = { id: string; name: string; rho: number };

export const MATERIALS: Material[] = [
  { id: 'al', name: 'алюминий', rho: 2.7 },
  { id: 'fe', name: 'железо', rho: 7.8 },
  { id: 'cu', name: 'медь', rho: 8.9 },
];

export const BODY_VOLUME = 20;
export const V1 = 40;
/** Разновесы: двух по 20 г и двух по 2 г хватает на все три тела. */
export const WEIGHTS = [100, 50, 20, 20, 10, 5, 2, 2, 1];
export const DENSITY_TOLERANCE = MENZURKA.minor / 2;

export const SAMPLE = MATERIALS[0];

export function bodyMass(material: Material = SAMPLE) {
  return Math.round(material.rho * BODY_VOLUME);
}

export function weightSum(onPan: readonly number[]) {
  return onPan.reduce((sum, index) => sum + (WEIGHTS[index] ?? 0), 0);
}

export function balanced(onPan: readonly number[], mass: number) {
  return Math.abs(weightSum(onPan) - mass) < 0.5;
}

/** Положительное число — тело тяжелее разновесов. */
export function beamTilt(onPan: readonly number[], mass: number) {
  const diff = mass - weightSum(onPan);
  return Math.max(-1, Math.min(1, diff / 12));
}

export function volumeLevel(depth: number, v1 = V1) {
  const d = Math.max(0, Math.min(1, depth));
  return Math.round((v1 + BODY_VOLUME * d) * 10) / 10;
}

export function densityOf(mass: number, volume: number) {
  return volume > 0 ? mass / volume : null;
}

/** Ближайшее вещество таблицы, если плотность попала в ±0,15 г/см³. */
export function materialName(rho: number) {
  const nearest = MATERIALS.reduce((best, item) => (Math.abs(item.rho - rho) < Math.abs(best.rho - rho) ? item : best));
  return Math.abs(nearest.rho - rho) <= 0.15 ? nearest.name : 'вещество не из таблицы';
}
