import { rheostatR, type Circuit } from '../circuit/solver';
import type { EmfReadings } from '../check/emf';
import { readX4 } from './circuit';
import { r1, r2, type NotebookPage, type Situation } from './round';

export type Phys = { emf: number; internalR: number; pos: [number, number] };

const abs = (x: number | null) => Math.abs(x ?? 0);

/** Две строки тетради и ЭДС при одном источнике и двух положениях реостата. */
export function protocolPage(phys: Phys, place: 'source' | 'load'): { page: NotebookPage; journal: EmfReadings } | null {
  const circuit: Circuit = { emf: phys.emf, internalR: phys.internalR };
  const open = readX4('source', false, phys.pos[0], circuit);
  const eRaw = abs(open.voltmeter);
  if (eRaw < 0.2) return null;
  const e = r1(eRaw);
  const loads: EmfReadings['loads'] = [];
  const rows = phys.pos.map((pos) => {
    const s = readX4(place, true, pos, circuit);
    const I = abs(s.ammeter);
    const U = abs(s.voltmeter);
    if (I < 0.03 || U < 0.2) return null;
    loads.push({ R: Math.round(rheostatR(pos) * 10) / 10, I, U });
    const i = r2(I);
    const u = r1(U);
    if (i <= 0) return null;
    return { I: i, U: u, r: r2((e - u) / i) };
  });
  if (rows[0] === null || rows[1] === null) return null;
  if (rows[0].I === rows[1].I && rows[0].U === rows[1].U) return null;
  return { page: { e, rows: [rows[0], rows[1]] }, journal: { e: eRaw, loads } };
}

function withSlip(base: NotebookPage, kind: 'closed-e' | 'ui' | 'scale' | 'arith'): NotebookPage {
  const rows: NotebookPage['rows'] = [
    { ...base.rows[0] },
    { ...base.rows[1] },
  ];
  if (kind === 'closed-e') return { e: rows[0].U, rows };
  if (kind === 'ui') {
    rows[1] = { ...rows[1], r: r2(rows[1].U / rows[1].I) };
    return { e: base.e, rows };
  }
  if (kind === 'scale') {
    const scaled = rows.map((row) => {
      const I = r2(row.I * 2);
      return { I, U: row.U, r: I > 0 ? r2((base.e - row.U) / I) : row.r };
    });
    return { e: base.e, rows: [scaled[0], scaled[1]] };
  }
  let bump = 0.5;
  const expected = (base.e - rows[0].U) / rows[0].I;
  while (Math.abs(r2(rows[0].r + bump) - expected) <= Math.max(0.02, 0.05 * Math.abs(expected))) bump += 0.5;
  rows[0] = { ...rows[0], r: r2(rows[0].r + bump) };
  return { e: base.e, rows };
}

export type Sample = {
  phys: Phys;
  pages: Record<Situation, NotebookPage>;
  /** Журнал приборов при вольтметре на источнике. Нужен сверке «всё верно». */
  journal: EmfReadings;
};

export function sample(phys: Phys): Sample | null {
  const source = protocolPage(phys, 'source');
  const load = protocolPage(phys, 'load');
  if (!source || !load) return null;
  return {
    phys,
    journal: source.journal,
    pages: {
      source: source.page,
      load: load.page,
      'closed-e': withSlip(source.page, 'closed-e'),
      ui: withSlip(source.page, 'ui'),
      scale: withSlip(source.page, 'scale'),
      arith: withSlip(source.page, 'arith'),
    },
  };
}

export const POS = [0.15, 0.25, 0.35, 0.45, 0.55, 0.7, 0.85, 1];

export function grid(emfs: number[], rs: number[]): Phys[] {
  const out: Phys[] = [];
  for (const emf of emfs) {
    for (const internalR of rs) {
      for (let i = 0; i < POS.length; i += 1) {
        for (let j = i + 1; j < POS.length; j += 1) out.push({ emf, internalR, pos: [POS[i], POS[j]] });
      }
    }
  }
  return out;
}

export const TRAIN_PHYS = grid([3.2, 4.5, 5.5], [0.35, 0.5, 0.9]);
export const VAL_PHYS = grid([6], [0.6]);
export const TEST_PHYS = grid([2.8, 8], [0.25, 1.4]);
