import type { LabModule } from '../types';
import { BLOCKS } from './blocks';
import { FRICTION } from './friction';
import { HOOKE } from './hooke';
import { INCLINE } from './incline';
import { LEVER } from './lever';
import { SLIDING } from './sliding';

/** Силы и простые механизмы: VII № 6, IX № 4, 5, 7, 8, 9. */
export const LABS: LabModule<any>[] = [HOOKE, FRICTION, SLIDING, LEVER, BLOCKS, INCLINE];
