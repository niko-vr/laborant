import { explainers as ixMotion } from './topics/ix-motion';
import { explainers as ixStatics } from './topics/ix-statics-conservation';
import { explainers as xElectro } from './topics/x-electro';
import { explainers as xThermo } from './topics/x-thermo';
import { explainers as xiOptics } from './topics/xi-optics';
import { explainers as xiOscillations } from './topics/xi-oscillations';
import { explainers as xiQuantum } from './topics/xi-quantum';
import type { Explainer } from './types';

export const EXPLAINERS: Explainer[] = [...ixMotion, ...ixStatics, ...xThermo, ...xElectro, ...xiOscillations, ...xiOptics, ...xiQuantum];

export const byId = (id: string) => EXPLAINERS.find((e) => e.id === id);
