import type { LabModule } from '../types';
import { VIII_2 } from './capacity';
import { VIII_1 } from './compare';
import { X_3 } from './humidity';
import { X_2 } from './isobar';
import { X_1 } from './isotherm';
import { X_3A } from './surface';

/** Теплота и молекулярная физика: VIII № 1–2, X № 1–3 и повышенный X № 3. */
export const LABS: LabModule<any>[] = [VIII_1, VIII_2, X_1, X_2, X_3, X_3A];
