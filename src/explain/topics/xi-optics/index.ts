import type { Explainer } from '../../types';
import { grating } from './grating';
import { interference } from './interference';
import { refraction } from './refraction';
import { totalReflection } from './totalReflection';
import { thinLens } from './thinLens';
import { rest } from './rest';

export const explainers: Explainer[] = [thinLens, refraction, totalReflection, grating, interference, ...rest];
