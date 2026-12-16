import type { LabModule } from '../types';
import { ACCELERATION } from './acceleration';
import { CIRCULAR_LAB } from './circular';
import { ENERGY_LAB } from './energy';
import { MOMENTUM_LAB } from './momentum';
import { HORIZONTAL } from './throw';
import { UNEVEN } from './uneven';

/** Движение: VII № 4, IX № 2, 3, 6, 11, 12. */
export const LABS: LabModule<any>[] = [UNEVEN, ACCELERATION, CIRCULAR_LAB, HORIZONTAL, MOMENTUM_LAB, ENERGY_LAB];
