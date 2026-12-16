import type { Explainer } from '../../types';
import { ampere } from './ampere';
import { capacitor } from './capacitor';
import { coulomb } from './coulomb';
import { fieldLines } from './fieldlines';
import { lenz } from './lenz';
import { lorentz } from './lorentz';
import { superposition } from './superposition';
import { rest } from './rest';

export const explainers: Explainer[] = [coulomb, fieldLines, superposition, capacitor, ampere, lorentz, lenz, ...rest];
