import type { Explainer } from '../../types';
import { archimedes } from './archimedes';
import { efficiency } from './efficiency';
import { energy } from './energy';
import { lever } from './lever';
import { momentum } from './momentum';
import { ohm } from './ohm';
import { reactive } from './reactive';
import { rest } from './rest';

export const explainers: Explainer[] = [lever, archimedes, momentum, reactive, energy, ohm, efficiency, ...rest];
