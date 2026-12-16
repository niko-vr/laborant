export type Reading = { placement: string; value: number };

export type Row = {
  label: string;
  written: number;
  ok: boolean;
  nearest: number | null;
};

export type Verdict = {
  rows: Row[];
  conclusion: { ok: boolean; text: string };
};

/** Половина цены деления амперметра (0,02 А). */
export const TOLERANCE = 0.01;

export const fmt = (v: number, digits = 2) => v.toFixed(digits).replace(/\.?0+$/, '').replace('.', ',') || '0';

export function compare(written: number[], readings: Reading[]): Verdict {
  const rows = written.map((value, index) => {
    const nearest = readings.length
      ? readings.reduce((best, r) => (Math.abs(r.value - value) < Math.abs(best - value) ? r.value : best), readings[0].value)
      : null;
    return {
      label: `Опыт ${index + 1}`,
      written: value,
      nearest,
      ok: nearest !== null && Math.abs(nearest - value) <= TOLERANCE + 1e-9,
    };
  });

  const places = new Set(readings.map((r) => r.placement)).size;
  const spread = readings.length ? Math.max(...readings.map((r) => r.value)) - Math.min(...readings.map((r) => r.value)) : 0;
  let conclusion: Verdict['conclusion'];
  if (places < 2) {
    conclusion = {
      ok: false,
      text: 'Амперметр стоял только в одном месте цепи.',
    };
  } else if (spread <= TOLERANCE * 2) {
    conclusion = { ok: true, text: `Подтверждается: в ${places} местах цепи одно значение.` };
  } else {
    conclusion = { ok: false, text: 'Показания в разных местах различались.' };
  }
  return { rows, conclusion };
}
