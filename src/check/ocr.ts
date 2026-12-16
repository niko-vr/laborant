import type { Page, PageRow } from '../labs/notebook';
import type { PSM } from 'tesseract.js';

/** Столбцы, которые надо заполнить числами со страницы. Производные — если они тоже написаны. */
export type DigitSpec = {
  columns: { key: string; digits: number }[];
  derived?: { key: string; digits: number }[];
  minRows: number;
  /** Если итог есть в тетради, одинокое число внизу страницы берём как него. */
  result?: { key: string };
};

const ONE = /^-?\d+(?:[.,]\d+)?$/;

/** Tesseract часто склеивает «4,5 0,75» в «4,50,75». Режем по известному числу знаков после запятой. */
function takeFixed(token: string, at: number, digits: number): { n: number; at: number } | null {
  const rest = token.slice(at);
  if (digits <= 0) {
    const m = rest.match(/^(\d+)/);
    if (!m) return null;
    return { n: Number(m[1]), at: at + m[1].length };
  }
  const m = rest.match(/^(\d+)[.,](\d+)/);
  if (!m || m[2].length < digits) return null;
  return { n: Number(`${m[1]}.${m[2].slice(0, digits)}`), at: at + m[1].length + 1 + digits };
}

function expandToken(token: string, widths: number[]): number[] | null {
  if (ONE.test(token)) {
    const n = Number(token.replace(',', '.'));
    return Number.isFinite(n) ? [n] : null;
  }
  const out: number[] = [];
  let at = 0;
  while (at < token.length) {
    const before = at;
    for (const w of widths) {
      const got = takeFixed(token, at, w);
      if (!got) return null;
      out.push(got.n);
      at = got.at;
    }
    if (at === before) return null;
  }
  return out.length ? out : null;
}

function numbersIn(line: string, widths: number[]): number[] {
  const glued = line.replace(/(\d)\s*([.,])\s*(\d)/g, '$1$2$3');
  const tokens = glued.match(/-?[\d.,]+/g) ?? [];
  const nums: number[] = [];
  for (const token of tokens) {
    const expanded = expandToken(token, widths);
    if (!expanded) return [];
    nums.push(...expanded);
  }
  return nums;
}

/** Строка распознанного текста → страница для сверки. Печатает числа, почерк сюда не входит. */
export function pageFromOcr(text: string, spec: DigitSpec): Page & { readable: boolean } {
  const need = spec.columns.length;
  const extra = spec.derived?.length ?? 0;
  const full = need + extra;
  const keys = [...spec.columns.map((c) => c.key), ...(spec.derived ?? []).map((d) => d.key)];
  const fullWidths = [...spec.columns.map((c) => c.digits), ...(spec.derived ?? []).map((d) => d.digits)];
  const colWidths = spec.columns.map((c) => c.digits);
  const rows: PageRow[] = [];
  const lone: number[] = [];
  for (const raw of text.split(/\n+/)) {
    const withDerived = numbersIn(raw, fullWidths);
    const nums = withDerived.length ? withDerived : numbersIn(raw, colWidths);
    if (spec.result && nums.length === 1 && need > 1) lone.push(nums[0]);
    let picked = nums;
    // Номер строки отбрасываем только когда чисел ровно на одно больше, чем в полной строке.
    // При одном производном столбце «номер + E I U» неотличим от «E I U r», поэтому полную строку не режем.
    if (nums.length === full + 1) picked = nums.slice(1);
    if (picked.length !== need && picked.length !== full) continue;
    const values: Record<string, number> = {};
    picked.forEach((n, i) => {
      values[keys[i]] = n;
    });
    rows.push({ values });
  }
  const result = spec.result && lone.length ? lone[lone.length - 1] : undefined;
  return { readable: rows.length >= Math.max(1, spec.minRows) && rows.length > 0, rows, result };
}

let workerPromise: Promise<{ recognize: (image: string) => Promise<{ data: { text: string } }>; terminate: () => Promise<unknown> }> | null = null;

/** Файлы лежат в public/tesseract и качаются только по кнопке, не в основном пакете страницы. */
function asset(name: string) {
  const dir = typeof window === 'undefined' ? `${process.cwd()}/public/tesseract` : `${import.meta.env.BASE_URL.replace(/\/?$/, '/')}tesseract`;
  return name ? `${dir}/${name}` : dir;
}

async function worker() {
  if (!workerPromise) {
    workerPromise = (async () => {
      const { createWorker } = await import('tesseract.js');
      const inBrowser = typeof window !== 'undefined';
      const langPath = asset('').replace(/\/$/, '');
      const w = await createWorker('eng', 1, {
        // В Node свой воркер из пакета. В браузере — файлы рядом с сайтом, без CDN.
        ...(inBrowser
          ? { workerPath: asset('worker.min.js'), corePath: asset('tesseract-core-lstm.wasm.js') }
          : {}),
        langPath,
        gzip: true,
        logger: () => undefined,
      });
      await w.setParameters({
        tessedit_char_whitelist: '0123456789.,-',
        tessedit_pageseg_mode: '6' as PSM,
      });
      return w;
    })().catch((e) => {
      workerPromise = null;
      throw e;
    });
  }
  return workerPromise;
}

/** Печатные цифры с фото. Картинка и распознавание остаются в браузере. */
export async function recognizeDigits(image: string, spec: DigitSpec): Promise<Page & { readable: boolean }> {
  const w = await worker();
  const { data } = await w.recognize(image);
  return pageFromOcr(data.text, spec);
}
