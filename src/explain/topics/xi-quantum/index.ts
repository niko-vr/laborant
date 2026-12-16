import type { Explainer } from '../../types';
import { bohr } from './bohr';
import { chain } from './chain';
import { decay } from './decay';
import { photoeffect } from './photoeffect';
import { rutherford } from './rutherford';
import { spectra } from './spectra';
import { rest } from './rest';

export const explainers: Explainer[] = [photoeffect, rutherford, bohr, spectra, decay, chain, ...rest];
