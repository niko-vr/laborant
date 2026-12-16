/** IX-7. Равновесие рычага. */

export const LEVER_WEIGHTS = [1, 2, 3] as const;
export const ARM_MIN = 5;
export const ARM_MAX = 40;
export const ARM_STEP = 5;
export const MOMENT_TOLERANCE = 0.005;

export type LeverSetup = { leftForce: number; leftArm: number; rightForce: number; rightArm: number };

export const moment = (force: number, armCm: number) => (force * armCm) / 100;
export const leverTilt = (setup: LeverSetup) => moment(setup.leftForce, setup.leftArm) - moment(setup.rightForce, setup.rightArm);
export const balanced = (setup: LeverSetup, tolerance = MOMENT_TOLERANCE) => Math.abs(leverTilt(setup)) <= tolerance + 1e-9;
export const snapArm = (cm: number) => Math.max(ARM_MIN, Math.min(ARM_MAX, Math.round(cm / ARM_STEP) * ARM_STEP));