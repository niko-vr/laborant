import type { Report } from '../check/report';
import { checkPage, measuredText, samplePage } from './notebook';
import { NotebookPage } from './NotebookPage';
import type { LabModule, Reading } from './types';

/** Разбор по журналу приборов: страница-пример из показаний ученика и сверка с ними. */
export function labReport(lab: LabModule<any>, readings: Reading[]): Report {
  if (lab.report) return lab.report(readings);
  const page = samplePage(lab.notebook, readings, lab.slip);
  return {
    ready: page !== null,
    page: page ? <NotebookPage nb={lab.notebook} page={page} title={`Лабораторная работа № ${lab.n}`} /> : null,
    measured: measuredText(lab.notebook, readings),
    items: page ? checkPage(lab.notebook, page, readings) : [],
  };
}
