/**
 * Модель цепей для работ VIII-4…6 (порт из старого проекта под Bench + solve).
 */

import {
  ammeterParallelBranch,
  solve,
  voltmeterAcrossJunctions,
  voltmeterOnResistor,
  voltmeterSeriesTarget,
  type Circuit,
  type Placed,
  type Wire,
} from '../../circuit/solver';

export const EMF = 4.5;

export const VOLTAGE_R = 10;
export const SERIES_R1 = 4;
export const SERIES_R2 = 6;
export const PARALLEL_R1 = 6;
export const PARALLEL_R2 = 3;

export const SERIES_TOL = 0.06;
export const PARALLEL_TOL = 0.03;

const closedParts = (ids: Placed['id'][], closed = true): Placed[] => ids.map((id) => ({ id, x: 0, y: 0, closed: id === 'key' ? closed : undefined }));

export const resistanceOf = (u: number, i: number) => (Math.abs(i) < 1e-6 ? null : Math.abs(u / i));

export function solveWires(parts: Placed[], wires: Wire[], circuit: Circuit) {
  return solve(parts, wires, circuit);
}

/** Ожидаемые отсчёты при правильной последовательной цепи VIII-4. */
export function expectVoltage(circuit: Circuit = { emf: EMF, internalR: 0.75, r: { resistor: VOLTAGE_R } }) {
  const parts = closedParts(['source', 'resistor', 'ammeter', 'voltmeter', 'key']);
  const wires: Wire[] = [
    { id: 'w1', a: { part: 'source', term: '+' }, b: { part: 'resistor', term: 'a' } },
    { id: 'w2', a: { part: 'resistor', term: 'b' }, b: { part: 'ammeter', term: '+' } },
    { id: 'w3', a: { part: 'ammeter', term: '-' }, b: { part: 'key', term: 'a' } },
    { id: 'w4', a: { part: 'key', term: 'b' }, b: { part: 'source', term: '-' } },
    { id: 'w5', a: { part: 'voltmeter', term: '+' }, b: { part: 'resistor', term: 'a' } },
    { id: 'w6', a: { part: 'voltmeter', term: '-' }, b: { part: 'resistor', term: 'b' } },
  ];
  const s = solveWires(parts, wires, circuit);
  return { I: s.ammeter ?? 0, U: s.voltmeter ?? 0, R: resistanceOf(s.voltmeter ?? 0, s.ammeter ?? 0) };
}

export function expectSeries(circuit: Circuit = { emf: EMF, internalR: 0.75, r: { r1: SERIES_R1, r2: SERIES_R2 } }) {
  const parts = closedParts(['source', 'r1', 'r2', 'ammeter', 'voltmeter', 'key']);
  const loop: Wire[] = [
    { id: 'w1', a: { part: 'source', term: '+' }, b: { part: 'key', term: 'b' } },
    { id: 'w2', a: { part: 'key', term: 'a' }, b: { part: 'r1', term: 'a' } },
    { id: 'w3', a: { part: 'r1', term: 'b' }, b: { part: 'r2', term: 'a' } },
    { id: 'w4', a: { part: 'r2', term: 'b' }, b: { part: 'ammeter', term: '+' } },
    { id: 'w5', a: { part: 'ammeter', term: '-' }, b: { part: 'source', term: '-' } },
  ];
  const s = solveWires(parts, loop, circuit);
  const I = s.ammeter ?? 0;
  const U1 = Math.abs(s.r1 ?? 0) * SERIES_R1;
  const U2 = Math.abs(s.r2 ?? 0) * SERIES_R2;
  const U = U1 + U2;
  return { I, U1, U2, U, R: resistanceOf(U, I) };
}

/** Параллельная цепь с колодками. */
export function expectParallel(circuit: Circuit = { emf: EMF, internalR: 0.75, r: { r1: PARALLEL_R1, r2: PARALLEL_R2 } }) {
  const parts = closedParts(['source', 'r1', 'r2', 'ammeter', 'voltmeter', 'key', 'junctionA', 'junctionB']);
  const w = (id: string, a: Wire['a'], b: Wire['b']): Wire => ({ id, a, b });
  const wires = [
    w('w1', { part: 'source', term: '-' }, { part: 'ammeter', term: '+' }),
    w('w2', { part: 'ammeter', term: '-' }, { part: 'junctionA', term: '1' }),
    w('w3', { part: 'junctionA', term: '2' }, { part: 'r1', term: 'a' }),
    w('w4', { part: 'r1', term: 'b' }, { part: 'junctionB', term: '1' }),
    w('w5', { part: 'junctionA', term: '3' }, { part: 'r2', term: 'a' }),
    w('w6', { part: 'r2', term: 'b' }, { part: 'junctionB', term: '2' }),
    w('w7', { part: 'junctionB', term: '3' }, { part: 'key', term: 'a' }),
    w('w8', { part: 'key', term: 'b' }, { part: 'source', term: '+' }),
    w('w9', { part: 'voltmeter', term: '+' }, { part: 'junctionB', term: '4' }),
    w('w10', { part: 'voltmeter', term: '-' }, { part: 'junctionA', term: '4' }),
  ];
  const s = solveWires(parts, wires, circuit);
  const U = Math.abs(s.voltmeter ?? 0);
  const I = Math.abs(s.ammeter ?? 0);
  const I1 = Math.abs(s.r1 ?? 0);
  const I2 = Math.abs(s.r2 ?? 0);
  return { I, I1, I2, U, R: resistanceOf(U, I) };
}

export { voltmeterOnResistor, voltmeterSeriesTarget, ammeterParallelBranch, voltmeterAcrossJunctions };

export function seriesSumOk(u1: number, u2: number, u: number) {
  return Math.abs(u - (u1 + u2)) <= SERIES_TOL;
}

export function parallelSumOk(i1: number, i2: number, i: number) {
  return Math.abs(i - (i1 + i2)) <= PARALLEL_TOL;
}