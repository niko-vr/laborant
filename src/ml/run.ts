import { writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { examples, rowsOf } from './dataset';
import { netProbs, reportOf, tuneGap } from './eval';
import { grid, sample, TEST_PHYS, TRAIN_PHYS, VAL_PHYS, type Phys } from './generate';
import { applyNorm, linearProbs, loss, normOf, trainLinear, trainNet, type Bundle } from './net';
import { SITUATIONS, samePage } from './round';

function aliasRate(phys: Phys[]): number {
  let n = 0;
  let hit = 0;
  for (const item of phys) {
    const s = sample(item);
    if (!s) continue;
    n += 1;
    if (samePage(s.pages.source, s.pages.load)) hit += 1;
  }
  return n ? hit / n : 0;
}

export function fit(): {
  bundle: Bundle;
  report: ReturnType<typeof reportOf>;
  val: ReturnType<typeof reportOf>;
  lab: ReturnType<typeof reportOf>;
  trainLoss: number;
} {
  const trainRows = rowsOf(TRAIN_PHYS);
  const valRows = rowsOf(VAL_PHYS);
  const testRows = rowsOf(TEST_PHYS);
  const { mean, std } = normOf(trainRows.map((row) => row.x));
  const trainEx = examples(trainRows, mean, std);
  const net = trainNet(
    trainEx.map((ex) => ({ x: ex.x.slice(), target: ex.target.slice() })),
    32,
    80,
    0.015,
    7,
  );
  const linear = trainLinear(
    trainEx.map((ex) => ({ x: ex.x.slice(), target: ex.target.slice() })),
    80,
    0.04,
    3,
  );
  const draft: Bundle = { mean, std, hidden: net.hidden, out: net.out, gap: 0.08 };
  const gap = tuneGap(valRows, (row) => netProbs(draft, row));
  const bundle: Bundle = { ...draft, gap };
  const linearGap = tuneGap(valRows, (row) => {
    const p = linearProbs(linear, applyNorm(bundle, row.x));
    return Object.fromEntries(SITUATIONS.map((name, i) => [name, p[i]])) as Record<(typeof SITUATIONS)[number], number>;
  });
  const report = reportOf(testRows, bundle, linear, linearGap, aliasRate(TEST_PHYS));
  const val = reportOf(valRows, bundle, linear, linearGap, aliasRate(VAL_PHYS));
  const labRows = rowsOf(grid([4.5], [0.5]));
  const lab = reportOf(labRows, bundle, linear, linearGap, aliasRate(grid([4.5], [0.5])));
  return { bundle, report, val, lab, trainLoss: loss(bundle, trainEx) };
}

export function main() {
  const started = Date.now();
  const { bundle, report, val, lab, trainLoss } = fit();
  const dir = dirname(fileURLToPath(import.meta.url));
  writeFileSync(join(dir, 'bundle.ts'), `import type { Bundle } from './net';\n\nexport const BUNDLE: Bundle = ${JSON.stringify(bundle)};\n`);
  const full = {
    ...report,
    trainLoss,
    val,
    lab,
    aliasTrain: aliasRate(TRAIN_PHYS),
    aliasVal: aliasRate(VAL_PHYS),
    seconds: Math.round((Date.now() - started) / 100) / 10,
  };
  writeFileSync(join(dir, 'metrics.json'), JSON.stringify(full, null, 2));
  console.log(JSON.stringify(full, null, 2));
}
