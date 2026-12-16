/** IX-9. Наклонная плоскость и КПД. */

export const G = 9.8;
export const LENGTH = 0.6;
export const BLOCK_MASS = 0.2;
export const MU = 0.13;
export const ANGLES = [20, 25, 30, 35, 40] as const;
export const DYNAMO = { max: 5, minor: 0.1 };

export const rad = (deg: number) => (deg * Math.PI) / 180;
export const heightOf = (angleDeg: number) => LENGTH * Math.sin(rad(angleDeg));
export const pullForce = (angleDeg: number, mass = BLOCK_MASS, mu = MU) =>
  mass * G * Math.sin(rad(angleDeg)) + mu * mass * G * Math.cos(rad(angleDeg));
export const usefulWork = (angleDeg: number, mass = BLOCK_MASS) => mass * G * heightOf(angleDeg);
export const totalWork = (force: number) => force * LENGTH;
export const efficiency = (angleDeg: number, force: number, mass = BLOCK_MASS) => {
  const spent = totalWork(force);
  if (!(spent > 0)) return null;
  return (usefulWork(angleDeg, mass) / spent) * 100;
};