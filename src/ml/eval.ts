import { SITUATIONS, type Situation } from './round';
import { decide, type Call } from './decide';
import { linearProbs, probsOf, type Bundle, type Layer } from './net';
import { ruleCall } from './rules';
import type { Row } from './dataset';

export type Slice = { n: number; hit: number };

export type Report = {
  pages: number;
  /** Доля страниц, за которыми стоит больше одной ситуации. */
  tiedShare: number;
  /** Доля физических опытов, где страницы «на источнике» и «на нагрузке» совпали. */
  sourceLoadAlias: number;
  separable: { net: Slice; linear: Slice; rule: Slice };
  tied: { net: Slice; linear: Slice; rule: Slice };
  gap: number;
  linearGap: number;
};

const empty = (): Slice => ({ n: 0, hit: 0 });

function sameSet(named: Situation[], set: Situation[]): boolean {
  if (named.length !== set.length) return false;
  const want = new Set(set);
  return named.every((name) => want.has(name));
}

function callOf(probs: Record<Situation, number>, gap: number): Pick<Call, 'tie' | 'named'> {
  const ranked = SITUATIONS.map((name) => ({ name, p: probs[name] })).sort((a, b) => b.p - a.p);
  const tie = ranked[0].p - ranked[1].p < gap;
  const named = tie ? ranked.filter((row) => ranked[0].p - row.p < gap).map((row) => row.name) : [ranked[0].name];
  return { tie, named };
}

function hits(rows: Row[], call: (row: Row) => Pick<Call, 'tie' | 'named'>): { separable: Slice; tied: Slice } {
  const separable = empty();
  const tied = empty();
  for (const row of rows) {
    const bucket = row.set.length === 1 ? separable : tied;
    bucket.n += 1;
    const got = call(row);
    const ok = row.set.length === 1 ? !got.tie && got.named[0] === row.set[0] : got.tie && sameSet(got.named, row.set);
    if (ok) bucket.hit += 1;
  }
  return { separable, tied };
}

export function tuneGap(rows: Row[], probs: (row: Row) => Record<Situation, number>): number {
  let best = 0.08;
  let bestScore = -1;
  for (let gap = 0.02; gap <= 0.45; gap += 0.01) {
    const { separable, tied } = hits(rows, (row) => callOf(probs(row), gap));
    const sep = separable.n ? separable.hit / separable.n : 0;
    const tie = tied.n ? tied.hit / tied.n : 0;
    const score = sep + tie;
    if (score > bestScore) {
      bestScore = score;
      best = Math.round(gap * 100) / 100;
    }
  }
  return best;
}

export function reportOf(
  rows: Row[],
  bundle: Bundle,
  linear: Layer,
  linearGap: number,
  sourceLoadAlias: number,
): Report {
  const net = hits(rows, (row) => {
    const call = decide(bundle, row.x);
    return { tie: call.tie, named: call.named };
  });
  const lin = hits(rows, (row) => {
    const p = linearProbs(linear, row.x.map((v, i) => (v - bundle.mean[i]) / bundle.std[i]));
    const probs = Object.fromEntries(SITUATIONS.map((name, i) => [name, p[i]])) as Record<Situation, number>;
    return callOf(probs, linearGap);
  });
  const rule = hits(rows, (row) => ({ tie: false, named: [ruleCall(row.page)] }));
  const tiedN = rows.filter((row) => row.set.length > 1).length;
  return {
    pages: rows.length,
    tiedShare: rows.length ? tiedN / rows.length : 0,
    sourceLoadAlias,
    separable: { net: net.separable, linear: lin.separable, rule: rule.separable },
    tied: { net: net.tied, linear: lin.tied, rule: rule.tied },
    gap: bundle.gap,
    linearGap,
  };
}

export function netProbs(bundle: Bundle, row: Row): Record<Situation, number> {
  return probsOf(bundle, row.x);
}
