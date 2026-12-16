import type { LabModule } from '../types';
import { DENSITY } from './density';
import { ERRORS } from './errors';
import { LENGTH } from './length';
import { SCALE } from './scale';
import { VOLUME } from './volume';

/** Измерения: VII № 1, 2, 3, 5 и IX № 1. */
export const LABS: LabModule<any>[] = [SCALE, LENGTH, VOLUME, DENSITY, ERRORS];
