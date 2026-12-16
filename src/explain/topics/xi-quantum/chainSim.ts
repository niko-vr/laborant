import { lcg } from './util';

export const ARENA = { x0: 6, x1: 354, y0: 36, y1: 290 };
export const ROD_X = [128, 206, 284];
export const ROD_W = 9;
const NEUTRON_SPEED = 110;
const HIT_R = 9;
const STEP = 1 / 120;
const T_MAX = 24;
const MIN_GAP = 31;
const INITIAL_DELAY = 0.4;
export const MAX_NUCLEI = 64;

export type Pt = { x: number; y: number };
export type Neutron = { birth: number; x0: number; y0: number; vx: number; vy: number; end: number; fate: 'fission' | 'escape' | 'absorbed' };
export type Nucleus = Pt & { fissionAt: number; ux: number; uy: number };
export type ChainSim = { nuclei: Nucleus[]; neutrons: Neutron[]; end: number; fissionTimes: number[] };

const CENTER: Pt = { x: 180, y: 162 };

/** Положения ядер, упорядоченные от центра: чем меньше ядер, тем компактнее «кусок урана». */
const makeLayout = (seed: number, gap = MIN_GAP): Pt[] => {
  const rnd = lcg(seed);
  const pts: Pt[] = [];
  let guard = 0;
  while (pts.length < MAX_NUCLEI && guard < 30000) {
    guard += 1;
    const x = 26 + rnd() * 308;
    const y = 54 + rnd() * 224;
    if (ROD_X.some((rx) => Math.abs(x - rx) < 16)) continue;
    if (pts.some((p) => Math.hypot(p.x - x, p.y - y) < gap)) continue;
    pts.push({ x, y });
  }
  return pts.sort((a, b) => Math.hypot(a.x - CENTER.x, a.y - CENTER.y) - Math.hypot(b.x - CENTER.x, b.y - CENTER.y));
};

export const LAYOUT: Pt[] = makeLayout(10);

/** Высота, до которой стержни вдвинуты в активную зону, при глубине rods (в процентах). */
export const rodBottom = (rods: number) => ARENA.y0 + (rods / 100) * (ARENA.y1 - ARENA.y0);

/** Мишень первого нейтрона: ядро, к которому он долетает по прямой, ничего не задев по дороге. */
function pickTarget(nuclei: Nucleus[]): Nucleus {
  const clear = nuclei.filter((c) => nuclei.every((m) => m === c || m.x >= c.x || Math.abs(m.y - c.y) > HIT_R + 2));
  const pool = clear.length > 0 ? clear : nuclei;
  const early = pool.filter((c) => c.x < ROD_X[0] - 16);
  if (early.length > 0) return early.reduce((a, c) => (Math.abs(c.x - 100) < Math.abs(a.x - 100) ? c : a));
  return pool.reduce((a, c) => (c.x < a.x ? c : a));
}

export function simulateChain(n: number, rods: number, layout: Pt[] = LAYOUT, seed = 71): ChainSim {
  const rnd = lcg(seed);
  const nuclei: Nucleus[] = layout.slice(0, n).map((p) => {
    const a = rnd() * Math.PI;
    return { ...p, fissionAt: Infinity, ux: Math.cos(a), uy: Math.sin(a) };
  });
  const neutrons: Neutron[] = [];
  const target = pickTarget(nuclei);
  const startX = ARENA.x0 + 4;
  neutrons.push({ birth: INITIAL_DELAY, x0: startX, y0: target.y, vx: NEUTRON_SPEED, vy: 0, end: Infinity, fate: 'escape' });
  const bottom = rodBottom(rods);
  const fissionTimes: number[] = [];
  let last = 0;

  const active: Neutron[] = [neutrons[0]];
  for (let step = Math.round(INITIAL_DELAY / STEP) + 1; step * STEP <= T_MAX && active.length > 0; step += 1) {
    const time = step * STEP;
    for (let i = active.length - 1; i >= 0; i -= 1) {
      const nt = active[i];
      const x = nt.x0 + nt.vx * (time - nt.birth);
      const y = nt.y0 + nt.vy * (time - nt.birth);
      let fate: Neutron['fate'] | null = null;
      let hit: Nucleus | null = null;
      if (x < ARENA.x0 || x > ARENA.x1 || y < ARENA.y0 || y > ARENA.y1) fate = 'escape';
      else if (rods > 0 && y < bottom && ROD_X.some((rx) => Math.abs(x - rx) < ROD_W / 2 + 2)) fate = 'absorbed';
      else {
        for (const nu of nuclei) {
          if (nu.fissionAt === Infinity && Math.hypot(nu.x - x, nu.y - y) < HIT_R) {
            hit = nu;
            fate = 'fission';
            break;
          }
        }
      }
      if (!fate) continue;
      nt.end = time;
      nt.fate = fate;
      active.splice(i, 1);
      last = Math.max(last, time);
      if (hit) {
        hit.fissionAt = time;
        fissionTimes.push(time);
        const k = rnd() < 0.5 ? 2 : 3;
        const a0 = rnd() * Math.PI * 2;
        for (let j = 0; j < k; j += 1) {
          const a = a0 + (j * Math.PI * 2) / k + (rnd() - 0.5) * 0.6;
          const born: Neutron = { birth: time, x0: hit.x, y0: hit.y, vx: Math.cos(a) * NEUTRON_SPEED, vy: Math.sin(a) * NEUTRON_SPEED, end: Infinity, fate: 'escape' };
          neutrons.push(born);
          active.push(born);
        }
      }
    }
  }
  return { nuclei, neutrons, end: last, fissionTimes };
}
