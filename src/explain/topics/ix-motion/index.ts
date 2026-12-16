import type { Explainer } from '../../types';
import { circular } from './circular';
import { friction } from './friction';
import { hooke } from './hooke';
import { kinematicGraphs } from './graphs';
import { newton2 } from './newton2';
import { horizontalThrow } from './throw';
import { relativity } from './relativity';
import { rest } from './rest';

export const explainers: Explainer[] = [relativity, kinematicGraphs, circular, newton2, hooke, friction, horizontalThrow, ...rest];
