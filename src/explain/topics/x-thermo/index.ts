import type { Explainer } from '../../types';
import { efficiency } from './efficiency';
import { firstLaw } from './first-law';
import { heatEngine } from './heat-engine';
import { isoprocesses } from './isoprocesses';
import { gasPressure } from './pressure';
import { semiconductors } from './semiconductors';
import { temperature } from './temperature';
import { rest } from './rest';

export const explainers: Explainer[] = [gasPressure, temperature, isoprocesses, firstLaw, heatEngine, efficiency, semiconductors, ...rest];
