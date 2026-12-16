import type { LabModule } from '../types';
import { BUOYANCY } from './buoyancy';
import { GRAVITY } from './gravity';
import { STIFFNESS } from './stiffness';
import { THREAD } from './thread';

/** Выталкивающая сила и механические колебания: IX № 10, XI № 1–3. */
export const LABS: LabModule<any>[] = [BUOYANCY, THREAD, GRAVITY, STIFFNESS];
