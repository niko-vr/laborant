import type { Reading } from './types';

/** Столбец, который ученик заполняет отсчётом прибора. */
export type Column = {
  key: string;
  /** Обозначение в TeX: `x`, `F_{упр}`, `t_1`. */
  label: string;
  unit: string;
  /** Сколько знаков после запятой пишет ученик. */
  digits: number;
  /** Допуск сверки с прибором — половина цены деления. */
  tol: number;
};

/** Столбец, который ученик вычисляет по своим же числам в строке. */
export type Derived = {
  key: string;
  label: string;
  unit: string;
  digits: number;
  /** Формула в TeX: `k = \frac{F}{x}`. */
  formula: string;
  calc: (v: Record<string, number>) => number | null;
  /** Относительный допуск арифметики, по умолчанию 3 %. */
  rel?: number;
};

/** Итог работы по всем строкам: среднее, КПД, ускорение свободного падения… */
export type Result = {
  key: string;
  label: string;
  unit: string;
  digits: number;
  formula?: string;
  calc: (rows: Record<string, number>[]) => number | null;
  /** Значение, заложенное в модель стола. Если задано — итог сверяется и с ним. */
  truth?: number;
  /** Относительный допуск итога к `truth`. */
  rel: number;
};

export type Notebook = {
  /** Подпись столбца опыта, если строки различаются не числом (поверхность, жидкость). */
  trial?: { label: string };
  columns: Column[];
  derived?: Derived[];
  result?: Result;
  minRows: number;
  maxRows?: number;
  /** Вывод, который должен получиться (для страницы-примера и подсказки). */
  conclusion: string;
};

export type PageRow = { trial?: string; values: Record<string, number> };
export type Page = { rows: PageRow[]; result?: number };

export type Item = { label: string; ok: boolean; text: string };

export const fmt = (v: number, digits = 2) => {
  if (!Number.isFinite(v)) return '—';
  // Не показываем на экране «−0» и хвосты округления меньше половины последнего знака.
  const safe = Object.is(v, -0) || Math.abs(v) < 0.5 * 10 ** -digits ? 0 : v;
  const s = safe.toFixed(digits);
  return (digits > 0 ? s.replace(/\.?0+$/, '') : s).replace('.', ',').replace('-', '−') || '0';
};

const round = (v: number, digits: number) => Math.round(v * 10 ** digits) / 10 ** digits;

/** Новый отсчёт заменяет прежний с тем же ключом и опытом. */
export function upsert(readings: Reading[], r: Reading): Reading[] {
  const rest = readings.filter((x) => !(x.key === r.key && (x.trial ?? '') === (r.trial ?? '')));
  return [...rest, r];
}

/** Опыты, в которых есть отсчёты по всем столбцам, в порядке первого появления. */
export function trials(nb: Notebook, readings: Reading[]): { trial: string; values: Record<string, number> }[] {
  const order: string[] = [];
  const by = new Map<string, Record<string, number>>();
  for (const r of readings) {
    const t = r.trial ?? '';
    if (!by.has(t)) {
      by.set(t, {});
      order.push(t);
    }
    by.get(t)![r.key] = r.value;
  }
  // Отсчёты без опыта (общие для всех строк, например начальное положение) подмешиваем в каждую строку.
  const shared = by.get('') ?? {};
  return order
    .filter((t) => t !== '' || order.length === 1)
    .map((t) => ({ trial: t, values: { ...shared, ...by.get(t)! } }))
    .filter((t) => nb.columns.every((c) => c.key in t.values));
}

const unitText = (u: string) => (u ? `\\ ${u}` : '');
const cell = (label: string, v: number, digits: number, unit: string) => `$${label} = ${fmt(v, digits).replace(',', '{,}')}${unitText(unit)}$`;

/** Страница, которую написал бы ученик по своим показаниям (с типичной ошибкой, если она задана). */
export function samplePage(nb: Notebook, readings: Reading[], slip?: (p: Page) => Page): Page | null {
  const ts = trials(nb, readings);
  if (ts.length === 0) return null;
  const take = ts.slice(-(nb.maxRows ?? Math.max(nb.minRows, 3)));
  const rows: PageRow[] = take.map((t) => {
    const values: Record<string, number> = {};
    for (const c of nb.columns) values[c.key] = round(t.values[c.key], c.digits);
    for (const d of nb.derived ?? []) {
      const v = d.calc(values);
      if (v !== null && Number.isFinite(v)) values[d.key] = round(v, d.digits);
    }
    return { trial: t.trial || undefined, values };
  });
  const r = nb.result?.calc(rows.map((x) => x.values));
  const page: Page = { rows, result: r !== null && r !== undefined && Number.isFinite(r) ? round(r, nb.result!.digits) : undefined };
  return slip ? slip(page) : page;
}

/** Сверка страницы с журналом приборов: отсчёты, арифметика по своим же числам и итог. */
export function checkPage(nb: Notebook, page: Page, readings: Reading[]): Item[] {
  const items: Item[] = [];
  const ts = trials(nb, readings);
  const used = new Set<string>();

  page.rows.forEach((row, k) => {
    const problems: string[] = [];
    const parts: string[] = [];
    // Опыт, которому строка ближе всего: сумма отклонений в долях допуска.
    let best: (typeof ts)[number] | null = null;
    let bestScore = Infinity;
    for (const t of ts) {
      let score = 0;
      for (const c of nb.columns) {
        const w = row.values[c.key];
        score += w === undefined ? 50 : Math.abs(w - t.values[c.key]) / c.tol;
      }
      if (used.has(t.trial)) score += 0.5;
      if (score < bestScore) {
        bestScore = score;
        best = t;
      }
    }
    if (best) used.add(best.trial);

    for (const c of nb.columns) {
      const w = row.values[c.key];
      if (w === undefined) {
        problems.push(`нет значения ${c.label}`);
        continue;
      }
      parts.push(cell(c.label, w, c.digits, c.unit));
      if (!best) continue;
      const truth = best.values[c.key];
      if (Math.abs(w - truth) > c.tol + 1e-9) problems.push(`прибор показывал ${cell(c.label, truth, c.digits + 1, c.unit)}`);
    }
    if (!best) problems.unshift('такого опыта на столе не было');

    for (const d of nb.derived ?? []) {
      const w = row.values[d.key];
      if (w === undefined) {
        problems.push(`не посчитано ${d.label}`);
        continue;
      }
      parts.push(cell(d.label, w, d.digits, d.unit));
      const expected = d.calc(row.values);
      if (expected === null || !Number.isFinite(expected)) continue;
      const tol = Math.max(Math.abs(expected) * (d.rel ?? 0.03), 0.6 * 10 ** -d.digits);
      if (Math.abs(w - expected) > tol) problems.push(`по твоим же числам ${cell(d.label, expected, d.digits, d.unit)}`);
    }

    items.push({
      label: `Опыт ${k + 1}: ${parts.join(', ')}`,
      ok: problems.length === 0,
      text: problems.length ? problems.map((p, i) => (i === 0 ? p[0].toUpperCase() + p.slice(1) : p)).join('; ') + '.' : 'Отсчёты совпадают с приборами, расчёт верный.',
    });
  });

  if (page.rows.length < nb.minRows) {
    items.push({ label: 'Опыты', ok: false, text: `Нужно не меньше ${nb.minRows}, записано ${page.rows.length}.` });
  }

  const res = nb.result;
  if (res) {
    const expected = res.calc(page.rows.map((r) => r.values));
    if (page.result === undefined) {
      items.push({ label: 'Итог', ok: false, text: `Не записан итог ${res.formula ? `$${res.formula}$` : `$${res.label}$`}.` });
    } else {
      const label = `Итог: ${cell(res.label, page.result, res.digits, res.unit)}`;
      const arithOk = expected === null || Math.abs(page.result - expected) <= Math.max(Math.abs(expected) * 0.03, 0.6 * 10 ** -res.digits);
      const truthOk = res.truth === undefined || Math.abs(page.result - res.truth) <= Math.abs(res.truth) * res.rel;
      let text = 'Посчитано верно.';
      if (!arithOk) text = `По твоим же строкам получается ${cell(res.label, expected!, res.digits, res.unit)}.`;
      else if (!truthOk) text = 'Расчёт сходится, но итог далёк от того, что даёт установка: проверь отсчёты.';
      items.push({ label, ok: arithOk && truthOk, text });
    }
  }
  return items;
}

/** Что показывали приборы — одной строкой для экрана проверки. */
export function measuredText(nb: Notebook, readings: Reading[]): string {
  const ts = trials(nb, readings);
  if (!ts.length) return 'полных опытов пока нет.';
  return (
    ts
      .slice(-4)
      .map((t) => nb.columns.map((c) => cell(c.label, round(t.values[c.key], c.digits + 1), c.digits + 1, c.unit)).join(', '))
      .join('; ') + '.'
  );
}
