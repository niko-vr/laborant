/** VII-6. Изучение силы трения — модель из школьного стенда. */

export const G = 9.8;

export type Surface = { name: string; muK: number; muS: number; color: string };

export const SURFACES: Surface[] = [
  { name: 'дерево', muK: 0.3, muS: 0.38, color: '#c9a978' },
  { name: 'пластик', muK: 0.2, muS: 0.27, color: '#9fb0bb' },
  { name: 'наждачная бумага', muK: 0.55, muS: 0.65, color: '#8c7a66' },
];

export const BLOCK_MASS = 0.2;
export const LOADS = [0, 0.1, 0.2] as const;
export const DYNAMO = { max: 5, minor: 0.1 };
export const TRAVEL_M = 0.55;

export const totalMass = (loadIdx: number) => BLOCK_MASS + (LOADS[loadIdx] ?? 0);
export const normalForce = (mass: number) => mass * G;
export const frictionForce = (mu: number, mass: number) => mu * normalForce(mass);
export const muOf = (force: number, mass: number) => force / normalForce(mass);
export const dialForce = (force: number) => Math.max(0, Math.min(DYNAMO.max, force));

export type PullState = { x: number; v: number; force: number };

export type PullParams = { surface: number; load: number };

export function pullStep(prev: PullState, target: number, params: PullParams, dt: number): PullState {
  const surface = SURFACES[Math.round(params.surface)] ?? SURFACES[0];
  const mass = totalMass(Math.round(params.load));
  const limit = frictionForce(surface.muS, mass);
  const k = 22;
  const damping = 6;
  const applied = k * (target - prev.x) - damping * prev.v;
  const still = Math.abs(prev.v) < 0.012;
  if (still && Math.abs(applied) <= limit) {
    return { x: prev.x, v: 0, force: applied };
  }
  const dir = Math.sign(prev.v || applied);
  const kinetic = frictionForce(surface.muK, mass) * dir;
  const a = (applied - kinetic) / mass;
  const v = prev.v + a * dt;
  return { x: prev.x + v * dt, v, force: kinetic };
}

export const kineticForce = (params: PullParams) => {
  const surface = SURFACES[Math.round(params.surface)] ?? SURFACES[0];
  return frictionForce(surface.muK, totalMass(Math.round(params.load)));
};