/** IX-5. Коэффициент трения скольжения. */

export const G = 9.8;
export const BLOCK_MASS = 0.2;
export const LOADS = [0, 0.1, 0.2] as const;
export const DYNAMO = { max: 5, minor: 0.1 };

export type Surface = { name: string; mu: number; color: string };

export const SURFACES: Surface[] = [
  { name: 'дерево', mu: 0.3, color: '#c9a978' },
  { name: 'пластик', mu: 0.2, color: '#9fb0bb' },
  { name: 'наждачная бумага', mu: 0.55, color: '#8c7a66' },
];

export const totalMass = (loadIdx: number) => BLOCK_MASS + (LOADS[loadIdx] ?? 0);
export const normalForce = (mass: number) => mass * G;
export const frictionForce = (mu: number, mass: number) => mu * normalForce(mass);
export const muOf = (force: number, mass: number) => force / normalForce(mass);

export function motionState(force: number, mu: number, mass: number): 'still' | 'uniform' | 'fast' {
  const need = frictionForce(mu, mass);
  if (force < need - 0.03) return 'still';
  if (force > need + 0.03) return 'fast';
  return 'uniform';
}