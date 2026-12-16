import type { Grade } from '../data/labs';
import { CIRCUIT_LABS } from './circuits';
import { LABS as FORCES } from './forces';
import { LABS as HEAT } from './heat';
import { LABS as MEASURE } from './measure';
import { LABS as MOTION } from './motion';
import { LABS as OPTICS } from './optics';
import { LABS as OSCILL } from './oscill';
import type { LabModule } from './types';

export const ALL_LABS: LabModule<any>[] = [...MEASURE, ...MOTION, ...FORCES, ...HEAT, ...CIRCUIT_LABS, ...OPTICS, ...OSCILL];

export const labById = (id: string) => ALL_LABS.find((l) => l.id === id);

export const labFor = (grade: Grade, n: number, level: 'base' | 'advanced' = 'base') =>
  ALL_LABS.find((l) => l.grade === grade && l.n === n && (l.level ?? 'base') === level);
