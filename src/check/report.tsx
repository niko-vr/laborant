import type { ReactNode } from 'react';
import { compare, fmt, type Reading } from './compare';
import { checkEmf, samplePage, type EmfReadings, type Item } from './emf';
import { EmfNotebook, SAMPLE_VALUES, SampleNotebook } from './SampleNotebook';

export type Report = {
  /** Есть ли с чем сверять. */
  ready: boolean;
  page: ReactNode;
  measured: string;
  items: Item[];
};

export function currentReport(readings: Reading[]): Report {
  const verdict = compare(SAMPLE_VALUES, readings);
  const places = new Set(readings.map((r) => r.placement)).size;
  const values = [...new Set(readings.map((r) => fmt(r.value)))];
  return {
    ready: readings.length > 0,
    page: <SampleNotebook />,
    measured: `${values.join(' и ')} А, амперметр стоял в ${places} ${places === 1 ? 'месте' : 'местах'} цепи.`,
    items: [
      ...verdict.rows.map((r) => ({
        label: `${r.label}: ${fmt(r.written)} А`,
        ok: r.ok,
        text: r.ok ? 'Совпадает с прибором.' : `Прибор показывал ${fmt(r.nearest ?? 0)} А.`,
      })),
      { label: 'Вывод', ok: verdict.conclusion.ok, text: verdict.conclusion.text },
    ],
  };
}

export function emfReport(rd: EmfReadings): Report {
  const page = samplePage(rd);
  const loads = rd.loads
    .slice(-2)
    .map((l) => `${fmt(l.I)} А и ${fmt(l.U, 1)} В`)
    .join('; ');
  return {
    ready: page !== null,
    page: page ? <EmfNotebook page={page} /> : null,
    measured: `без тока ${rd.e === null ? 'вольтметр на источнике не стоял' : `${fmt(rd.e, 1)} В`}; под нагрузкой ${loads || '—'}.`,
    items: page ? checkEmf(page, rd) : [],
  };
}
