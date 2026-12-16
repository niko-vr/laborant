import { rheostatR, voltmeterOnSource, type Placed, type Solution } from '../circuit/solver';
import { fmt } from './compare';

export type Load = { R: number; I: number; U: number };
export type EmfReadings = { e: number | null; loads: Load[] };
export const EMPTY_EMF: EmfReadings = { e: null, loads: [] };

/** Половина цены деления: амперметр 0,05 А, вольтметр 0,2 В. */
export const TOL_I = 0.025;
export const TOL_U = 0.1;

/** Что записать в журнал прибора из устоявшегося состояния цепи. */
export function recordEmf(rd: EmfReadings, s: Solution, parts: Placed[], ammeterMax: number): EmfReadings {
  const v = s.voltmeter ?? 0;
  const i = s.ammeter ?? 0;
  if (voltmeterOnSource(s) && Math.abs(s.source) < 0.005 && v > 0.1) return { ...rd, e: v };
  const rheo = parts.find((p) => p.id === 'rheostat');
  if (!rheo || i <= 0.01 || i > ammeterMax || v <= 0.1) return rd;
  const R = Math.round(rheostatR(rheo.pos) * 10) / 10;
  return { ...rd, loads: [...rd.loads.filter((l) => l.R !== R), { R, I: i, U: v }] };
}

export type PageRow = { I: number; U: number; r: number };
export type Page = { e: number; rows: PageRow[] };

const r2 = (x: number) => Math.round(x * 100) / 100;
const r1 = (x: number) => Math.round(x * 10) / 10;

/**
 * Страница-пример из настоящих показаний ученика с двумя типичными ошибками:
 * если ЭДС не измеряли, записано напряжение под нагрузкой; во втором опыте r посчитано как U/I.
 */
export function samplePage(rd: EmfReadings): Page | null {
  const loads = rd.loads.slice(-2);
  if (!loads.length) return null;
  const e = r1(rd.e ?? loads[0].U);
  const rows = loads.map((l, k) => {
    const I = r2(l.I);
    const U = r1(l.U);
    return { I, U, r: k === 1 ? r1(U / I) : r2((e - U) / I) };
  });
  return { e, rows };
}

export type Item = { label: string; ok: boolean; text: string };

export function checkEmf(page: Page, rd: EmfReadings): Item[] {
  const items: Item[] = [];
  const eLabel = `ЭДС: ${fmt(page.e, 1)} В`;
  if (rd.e === null) {
    items.push({ label: eLabel, ok: false, text: 'ЭДС не измерялась: без тока вольтметр на клеммах источника не стоял.' });
  } else if (Math.abs(page.e - rd.e) <= TOL_U) {
    items.push({ label: eLabel, ok: true, text: 'Совпадает с прибором.' });
  } else if (rd.loads.some((l) => Math.abs(l.U - page.e) <= TOL_U)) {
    items.push({ label: eLabel, ok: false, text: `Это напряжение при замкнутом ключе. Без тока вольтметр показывал ${fmt(rd.e, 1)} В.` });
  } else {
    items.push({ label: eLabel, ok: false, text: `Вольтметр показывал ${fmt(rd.e, 1)} В.` });
  }

  page.rows.forEach((row, k) => {
    const label = `Опыт ${k + 1}: I = ${fmt(row.I)} А, U = ${fmt(row.U, 1)} В, r = ${fmt(row.r)} Ом`;
    const load = rd.loads.reduce<Load | null>((best, l) => (!best || Math.abs(l.I - row.I) < Math.abs(best.I - row.I) ? l : best), null);
    const problems: string[] = [];
    if (!load || Math.abs(load.I - row.I) > TOL_I) problems.push(`амперметр показывал ${load ? fmt(load.I) : '—'} А`);
    if (!load || Math.abs(load.U - row.U) > TOL_U) problems.push(`вольтметр показывал ${load ? fmt(load.U, 1) : '—'} В`);
    const expected = (page.e - row.U) / row.I;
    const calcOk = Math.abs(row.r - expected) <= Math.max(0.02, 0.05 * Math.abs(expected));
    if (!calcOk) {
      const isUI = Math.abs(row.r - row.U / row.I) <= 0.05 * (row.U / row.I);
      problems.push(isUI ? 'это U/I — сопротивление внешней цепи, а не r' : `по твоим же числам r = ${fmt(expected)} Ом`);
    }
    items.push({
      label,
      ok: problems.length === 0,
      text: problems.length ? problems.map((p, i) => (i === 0 ? p[0].toUpperCase() + p.slice(1) : p)).join('; ') + '.' : 'Отсчёты совпадают с приборами, расчёт верный.',
    });
  });

  if (rd.loads.length < 2) items.push({ label: 'Опытов', ok: false, text: 'Опыт только один — r не с чем сравнить.' });
  return items;
}
