export type PartKind =
  | 'source'
  | 'lamp'
  | 'key'
  | 'ammeter'
  | 'voltmeter'
  | 'rheostat'
  | 'resistor'
  | 'r1'
  | 'r2'
  | 'junctionA'
  | 'junctionB';

export type Placed = {
  id: PartKind;
  x: number;
  y: number;
  closed?: boolean;
  /** Положение ползунка реостата: 0 — левый край, 1 — правый. */
  pos?: number;
};

export type End = { part: PartKind; term: string };
export type Wire = { id: string; a: End; b: End };

export const SOURCE_EMF = 4.5;
export const SOURCE_R = 0.75;
export const LAMP_R = 18;
export const AMMETER_R = 0.02;
export const KEY_R = 0.001;
export const WIRE_R = 0.0001;
export const AMMETER_LIMIT = 0.6;
export const VOLTMETER_R = 20000;
export const RHEOSTAT_MAX = 10;
export const RHEOSTAT_MIN_POS = 0.05;

export type Circuit = {
  emf: number;
  internalR: number;
  /** Сопротивления резисторов на столе (зависят от работы). */
  r?: Partial<Record<'resistor' | 'r1' | 'r2', number>>;
};
export const LAMP_CIRCUIT: Circuit = { emf: SOURCE_EMF, internalR: SOURCE_R };

export const DEFAULT_R = { resistor: 10, r1: 4, r2: 6 } as const;

export const partResistance = (id: PartKind, circuit: Circuit = LAMP_CIRCUIT): number | null => {
  if (id === 'resistor') return circuit.r?.resistor ?? DEFAULT_R.resistor;
  if (id === 'r1') return circuit.r?.r1 ?? DEFAULT_R.r1;
  if (id === 'r2') return circuit.r?.r2 ?? DEFAULT_R.r2;
  return null;
};

export const rheostatR = (pos = 1) => Math.max(RHEOSTAT_MIN_POS, Math.min(1, pos)) * RHEOSTAT_MAX;

export const TERMINALS: Record<PartKind, string[]> = {
  source: ['+', '-'],
  lamp: ['a', 'b'],
  key: ['a', 'b'],
  ammeter: ['+', '-'],
  voltmeter: ['+', '-'],
  rheostat: ['a', 'b'],
  resistor: ['a', 'b'],
  r1: ['a', 'b'],
  r2: ['a', 'b'],
  junctionA: ['1', '2', '3', '4'],
  junctionB: ['1', '2', '3', '4'],
};

export type Solution = {
  ammeter: number | null;
  voltmeter: number | null;
  lamp: number | null;
  rheostat: number | null;
  resistor: number | null;
  r1: number | null;
  r2: number | null;
  lampPower: number;
  source: number;
  /** Ток в проводе от конца a к концу b. */
  wires: Map<string, number>;
  nets: Map<string, number>;
};

const key = (e: End) => `${e.part}:${e.term}`;

function nets(parts: Placed[], wires: Wire[]): Map<string, number> {
  const parent = new Map<string, string>();
  const find = (k: string): string => {
    let root = k;
    while (parent.get(root) !== root) root = parent.get(root)!;
    let node = k;
    while (parent.get(node) !== root) {
      const next = parent.get(node)!;
      parent.set(node, root);
      node = next;
    }
    return root;
  };
  for (const p of parts) for (const t of TERMINALS[p.id]) parent.set(key({ part: p.id, term: t }), key({ part: p.id, term: t }));
  for (const w of wires) {
    const a = key(w.a);
    const b = key(w.b);
    if (!parent.has(a) || !parent.has(b)) continue;
    parent.set(find(a), find(b));
  }
  const index = new Map<string, number>();
  const result = new Map<string, number>();
  for (const k of parent.keys()) {
    const root = find(k);
    if (!index.has(root)) index.set(root, index.size);
    result.set(k, index.get(root)!);
  }
  return result;
}

function solveLinear(a: number[][], b: number[]): number[] {
  const n = b.length;
  for (let col = 0; col < n; col += 1) {
    let pivot = col;
    for (let row = col + 1; row < n; row += 1) if (Math.abs(a[row][col]) > Math.abs(a[pivot][col])) pivot = row;
    [a[col], a[pivot]] = [a[pivot], a[col]];
    [b[col], b[pivot]] = [b[pivot], b[col]];
    const d = a[col][col];
    if (Math.abs(d) < 1e-15) continue;
    for (let row = 0; row < n; row += 1) {
      if (row === col) continue;
      const f = a[row][col] / d;
      if (f === 0) continue;
      for (let k = col; k < n; k += 1) a[row][k] -= f * a[col][k];
      b[row] -= f * b[col];
    }
  }
  return b.map((v, i) => (Math.abs(a[i][i]) < 1e-15 ? 0 : v / a[i][i]));
}

/**
 * Узловые потенциалы по клеммам: источник — ЭДС с внутренним сопротивлением,
 * приборы и провода — резисторы. Провод очень мал, но конечен, чтобы знать ток в каждом.
 */
export function solve(parts: Placed[], wires: Wire[], circuit: Circuit = LAMP_CIRCUIT): Solution {
  const netOf = nets(parts, wires);
  const has = (id: PartKind) => parts.find((p) => p.id === id);
  const node = new Map<string, number>();
  for (const k of netOf.keys()) node.set(k, node.size);
  const n = node.size;
  const g = Array.from({ length: n }, () => new Array<number>(n).fill(0));
  const i = new Array<number>(n).fill(0);
  const leak = 1e-7;
  for (let k = 0; k < n; k += 1) g[k][k] += leak;

  const stamp = (a: number, b: number, conductance: number) => {
    g[a][a] += conductance;
    g[b][b] += conductance;
    g[a][b] -= conductance;
    g[b][a] -= conductance;
  };
  const net = (part: PartKind, term: string) => node.get(`${part}:${term}`)!;
  const live = wires.filter((w) => node.has(key(w.a)) && node.has(key(w.b)));
  for (const w of live) stamp(node.get(key(w.a))!, node.get(key(w.b))!, 1 / WIRE_R);

  const junctionStamp = (part: 'junctionA' | 'junctionB') => {
    const ts = TERMINALS[part];
    const nodes = ts.map((t) => net(part, t));
    for (let i = 0; i < nodes.length; i += 1) {
      for (let j = i + 1; j < nodes.length; j += 1) stamp(nodes[i], nodes[j], 1 / KEY_R);
    }
  };

  for (const p of parts) {
    if (p.id === 'lamp') stamp(net('lamp', 'a'), net('lamp', 'b'), 1 / LAMP_R);
    if (p.id === 'ammeter') stamp(net('ammeter', '+'), net('ammeter', '-'), 1 / AMMETER_R);
    if (p.id === 'voltmeter') stamp(net('voltmeter', '+'), net('voltmeter', '-'), 1 / VOLTMETER_R);
    if (p.id === 'rheostat') stamp(net('rheostat', 'a'), net('rheostat', 'b'), 1 / rheostatR(p.pos));
    const rx = partResistance(p.id, circuit);
    if (rx !== null) stamp(net(p.id, 'a'), net(p.id, 'b'), 1 / rx);
    if (p.id === 'junctionA' || p.id === 'junctionB') junctionStamp(p.id);
    if (p.id === 'key' && p.closed) stamp(net('key', 'a'), net('key', 'b'), 1 / KEY_R);
    if (p.id === 'source') {
      const plus = net('source', '+');
      const minus = net('source', '-');
      stamp(plus, minus, 1 / circuit.internalR);
      i[plus] += circuit.emf / circuit.internalR;
      i[minus] -= circuit.emf / circuit.internalR;
    }
  }

  const v = n > 0 ? solveLinear(g, i) : [];
  const volt = (part: PartKind, term: string) => v[net(part, term)] ?? 0;
  const lamp = has('lamp') ? (volt('lamp', 'a') - volt('lamp', 'b')) / LAMP_R : null;
  const ammeter = has('ammeter') ? (volt('ammeter', '+') - volt('ammeter', '-')) / AMMETER_R : null;
  const voltmeter = has('voltmeter') ? volt('voltmeter', '+') - volt('voltmeter', '-') : null;
  const rheo = has('rheostat');
  const rheostat = rheo ? (volt('rheostat', 'a') - volt('rheostat', 'b')) / rheostatR(rheo.pos) : null;
  const branchI = (part: 'resistor' | 'r1' | 'r2') => {
    if (!has(part)) return null;
    const r = partResistance(part, circuit)!;
    return clean((volt(part, 'a') - volt(part, 'b')) / r);
  };
  const source = has('source') ? (circuit.emf - (volt('source', '+') - volt('source', '-'))) / circuit.internalR : 0;
  const wireCurrent = new Map<string, number>();
  for (const w of live) wireCurrent.set(w.id, clean((v[node.get(key(w.a))!] - v[node.get(key(w.b))!]) / WIRE_R));
  return {
    wires: wireCurrent,
    ammeter: ammeter === null ? null : clean(ammeter),
    voltmeter: voltmeter === null ? null : clean(voltmeter),
    rheostat: rheostat === null ? null : clean(rheostat),
    lamp: lamp === null ? null : clean(lamp),
    resistor: branchI('resistor'),
    r1: branchI('r1'),
    r2: branchI('r2'),
    lampPower: lamp === null ? 0 : lamp * lamp * LAMP_R,
    source: clean(source),
    nets: netOf,
  };
}

function clean(x: number): number {
  return Math.abs(x) < 1e-6 ? 0 : x;
}

/** Где стоит амперметр: какие клеммы других приборов на его «+» и «−». */
export function ammeterPlacement(parts: Placed[], solution: Solution): string {
  if (!parts.find((p) => p.id === 'ammeter')) return '';
  const side = (term: string) => {
    const target = solution.nets.get(`ammeter:${term}`);
    return [...solution.nets.entries()]
      .filter(([k, n]) => n === target && !k.startsWith('ammeter:'))
      .map(([k]) => k)
      .sort()
      .join(',');
  };
  return `${side('+')}|${side('-')}`;
}

const sameNet = (s: Solution, a: string, b: string) => s.nets.has(a) && s.nets.get(a) === s.nets.get(b);

/** Прибор включён между клеммами a и b (в любом порядке полярности), но не замкнут сам на себя. */
const acrossTerminals = (s: Solution, x: string, y: string, a: string, b: string) => {
  if (!s.nets.has(x) || !s.nets.has(y) || !s.nets.has(a) || !s.nets.has(b)) return false;
  if (s.nets.get(x) === s.nets.get(y) || s.nets.get(a) === s.nets.get(b)) return false;
  return (sameNet(s, x, a) && sameNet(s, y, b)) || (sameNet(s, x, b) && sameNet(s, y, a));
};

/** Вольтметр подключён параллельно клеммам a и b (полярность не важна). */
export function voltmeterAcrossTerminals(s: Solution, a: string, b: string): boolean {
  return acrossTerminals(s, 'voltmeter:+', 'voltmeter:-', a, b);
}

/** Амперметр подключён параллельно клеммам a и b (полярность не важна). */
export function ammeterAcrossTerminals(s: Solution, a: string, b: string): boolean {
  return acrossTerminals(s, 'ammeter:+', 'ammeter:-', a, b);
}

/** Амперметр стоит на концах резистора — это параллельное включение, а не последовательное. */
export function ammeterAcrossResistor(s: Solution, part: 'r1' | 'r2' | 'resistor'): boolean {
  return ammeterAcrossTerminals(s, `${part}:a`, `${part}:b`);
}

/** Прибор вообще касается цепи хотя бы одной клеммой. */
export function meterTouchesCircuit(s: Solution, part: 'ammeter' | 'voltmeter'): boolean {
  const own = new Set(TERMINALS[part].map((t) => s.nets.get(`${part}:${t}`)));
  for (const [k, n] of s.nets) if (!k.startsWith(`${part}:`) && own.has(n)) return true;
  return false;
}

/** Вольтметр подключён прямо к клеммам источника, «+» к «+». */
export function voltmeterOnSource(s: Solution): boolean {
  return sameNet(s, 'voltmeter:+', 'source:+') && sameNet(s, 'voltmeter:-', 'source:-');
}

/** Вольтметр стоит в разрыве последовательной цепи. */
export function voltmeterInSeriesCircuit(s: Solution, parts: Placed[]): boolean {
  if (!parts.find((p) => p.id === 'voltmeter')) return false;
  const a = Math.abs(s.ammeter ?? 0);
  const v = Math.abs(s.voltmeter ?? 0);
  return a < 0.005 && v > 0.5 * SOURCE_EMF;
}

export type SeriesVoltTarget = 'r1' | 'r2' | 'both' | null;

/** К какому участку подключён вольтметр (последовательное соединение). */
export function voltmeterSeriesTarget(s: Solution): SeriesVoltTarget {
  if (voltmeterAcrossTerminals(s, 'r1:a', 'r1:b')) return 'r1';
  if (voltmeterAcrossTerminals(s, 'r2:a', 'r2:b')) return 'r2';
  // Общий конец двух последовательно соединённых резисторов — их середина.
  // Второй конец каждого резистора образует внешние концы всей пары.
  const ends1 = ['r1:a', 'r1:b'];
  const ends2 = ['r2:a', 'r2:b'];
  for (const a of ends1) {
    for (const b of ends2) {
      if (!sameNet(s, a, b)) continue;
      const free1 = ends1.find((t) => t !== a)!;
      const free2 = ends2.find((t) => t !== b)!;
      if (voltmeterAcrossTerminals(s, free1, free2)) return 'both';
    }
  }
  return null;
}

export type ParallelAmmBranch = 'main' | 'r1' | 'r2' | null;

const junctionNets = (s: Solution, part: 'junctionA' | 'junctionB') =>
  TERMINALS[part].map((t) => s.nets.get(`${part}:${t}`)!);

const onJunction = (s: Solution, part: 'junctionA' | 'junctionB', term: string) => {
  const n = s.nets.get(term);
  return n !== undefined && junctionNets(s, part).includes(n);
};

/** Где стоит амперметр в параллельной цепи. */
export function ammeterParallelBranch(s: Solution): ParallelAmmBranch {
  const on = (a: string, b: string) => sameNet(s, a, b);
  const toMinus = (term: string) => on(term, 'source:-');
  // Амперметр на концах резистора или между колодками A и B — это не последовательная ветвь.
  if (ammeterAcrossResistor(s, 'r1') || ammeterAcrossResistor(s, 'r2')) return null;
  if (
    (onJunction(s, 'junctionA', 'ammeter:+') && onJunction(s, 'junctionB', 'ammeter:-')) ||
    (onJunction(s, 'junctionA', 'ammeter:-') && onJunction(s, 'junctionB', 'ammeter:+'))
  ) {
    return null;
  }
  if ((toMinus('ammeter:+') && onJunction(s, 'junctionA', 'ammeter:-')) || (toMinus('ammeter:-') && onJunction(s, 'junctionA', 'ammeter:+'))) {
    return 'main';
  }
  const onResistor = (term: string, part: 'r1' | 'r2') => on(term, `${part}:a`) || on(term, `${part}:b`);
  const branch = (part: 'r1' | 'r2') =>
    (onJunction(s, 'junctionA', 'ammeter:+') && onResistor('ammeter:-', part)) ||
    (onJunction(s, 'junctionA', 'ammeter:-') && onResistor('ammeter:+', part)) ||
    (onJunction(s, 'junctionB', 'ammeter:+') && onResistor('ammeter:-', part)) ||
    (onJunction(s, 'junctionB', 'ammeter:-') && onResistor('ammeter:+', part));
  if (branch('r1')) return 'r1';
  if (branch('r2')) return 'r2';
  // Главная ветвь со стороны ключа: амперметр в разрыве между B и ключом или между ключом и «+» источника.
  const onKey = (term: string) => on(term, 'key:a') || on(term, 'key:b');
  const acrossKey = ammeterAcrossTerminals(s, 'key:a', 'key:b');
  if (!acrossKey) {
    if (
      (onJunction(s, 'junctionB', 'ammeter:+') && (onKey('ammeter:-') || on('ammeter:-', 'source:+'))) ||
      (onJunction(s, 'junctionB', 'ammeter:-') && (onKey('ammeter:+') || on('ammeter:+', 'source:+'))) ||
      (on('ammeter:+', 'source:+') && onKey('ammeter:-')) ||
      (on('ammeter:-', 'source:+') && onKey('ammeter:+'))
    ) {
      return 'main';
    }
  }
  return null;
}

/** Вольтметр между узлами A и B (параллельная цепь), полярность не важна. */
export function voltmeterSpansJunctions(s: Solution): boolean {
  return (
    (onJunction(s, 'junctionB', 'voltmeter:+') && onJunction(s, 'junctionA', 'voltmeter:-')) ||
    (onJunction(s, 'junctionB', 'voltmeter:-') && onJunction(s, 'junctionA', 'voltmeter:+'))
  );
}

/** Вольтметр между узлами A и B в верной полярности. */
export function voltmeterAcrossJunctions(s: Solution): boolean {
  return onJunction(s, 'junctionB', 'voltmeter:+') && onJunction(s, 'junctionA', 'voltmeter:-');
}

/** Вольтметр параллельно одному резистору (работа VIII-4). */
export function voltmeterOnResistor(s: Solution): boolean {
  return sameNet(s, 'voltmeter:+', 'resistor:a') && sameNet(s, 'voltmeter:-', 'resistor:b');
}
