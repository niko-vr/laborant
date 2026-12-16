import { solve, voltmeterOnSource, type Circuit, type Placed, type Solution, type Wire } from '../circuit/solver';

export type VoltPlace = 'source' | 'load';

/** Цепь X-4: источник, ключ, амперметр и реостат последовательно, вольтметр на источнике или на реостате. */
export function x4Circuit(place: VoltPlace, keyClosed: boolean, pos: number): { parts: Placed[]; wires: Wire[] } {
  const parts: Placed[] = [
    { id: 'source', x: 0, y: 0 },
    { id: 'key', x: 0, y: 0, closed: keyClosed },
    { id: 'ammeter', x: 0, y: 0 },
    { id: 'rheostat', x: 0, y: 0, pos },
    { id: 'voltmeter', x: 0, y: 0 },
  ];
  const wires: Wire[] = [
    { id: 's-k', a: { part: 'source', term: '+' }, b: { part: 'key', term: 'a' } },
    { id: 'k-a', a: { part: 'key', term: 'b' }, b: { part: 'ammeter', term: '+' } },
    { id: 'a-r', a: { part: 'ammeter', term: '-' }, b: { part: 'rheostat', term: 'a' } },
    { id: 'r-s', a: { part: 'rheostat', term: 'b' }, b: { part: 'source', term: '-' } },
  ];
  if (place === 'source') {
    wires.push(
      { id: 'v+', a: { part: 'voltmeter', term: '+' }, b: { part: 'source', term: '+' } },
      { id: 'v-', a: { part: 'voltmeter', term: '-' }, b: { part: 'source', term: '-' } },
    );
  } else {
    wires.push(
      { id: 'v+', a: { part: 'voltmeter', term: '+' }, b: { part: 'rheostat', term: 'a' } },
      { id: 'v-', a: { part: 'voltmeter', term: '-' }, b: { part: 'rheostat', term: 'b' } },
    );
  }
  return { parts, wires };
}

export function readX4(place: VoltPlace, keyClosed: boolean, pos: number, circuit: Circuit): Solution {
  const { parts, wires } = x4Circuit(place, keyClosed, pos);
  const s = solve(parts, wires, circuit);
  if (place === 'source' && !voltmeterOnSource(s)) throw new Error('вольтметр не на источнике');
  if (place === 'load' && voltmeterOnSource(s)) throw new Error('вольтметр оказался на источнике');
  return s;
}
