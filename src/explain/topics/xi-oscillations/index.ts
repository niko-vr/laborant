import type { Explainer } from '../../types';
import { alternating } from './alternating';
import { circuit } from './circuit';
import { energy } from './energy';
import { harmonic } from './harmonic';
import { pendulums } from './pendulums';
import { resonance } from './resonance';
import { wave } from './wave';
import { rest } from './rest';

export const explainers: Explainer[] = [harmonic, pendulums, energy, resonance, wave, circuit, alternating, ...rest];
