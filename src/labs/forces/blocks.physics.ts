/** IX-8. Неподвижный и подвижный блоки. */

export type BlockMode = 'fixed' | 'movable';

export const LOAD_P = 2.0;
export const BLOCK_WEIGHT = 0.2;
export const LIFT_H = 0.3;
export const YANK_EXTRA = 0.4;
export const DYNAMO = { max: 5, minor: 0.1 };

export const neededForce = (mode: BlockMode) => (mode === 'fixed' ? LOAD_P : (LOAD_P + BLOCK_WEIGHT) / 2);
export const ropeDistance = (mode: BlockMode, h = LIFT_H) => (mode === 'fixed' ? h : 2 * h);
export const forceGain = (mode: BlockMode) => LOAD_P / neededForce(mode);
export const yankForce = (mode: BlockMode) => neededForce(mode) + YANK_EXTRA;
export const usefulWork = (h = LIFT_H) => LOAD_P * h;
export const totalWork = (mode: BlockMode, h = LIFT_H) => neededForce(mode) * ropeDistance(mode, h);
export const efficiency = (mode: BlockMode, h = LIFT_H) => usefulWork(h) / totalWork(mode, h);