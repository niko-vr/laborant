/**
 * Встроенный урок Лаборанта к каждой лабораторной работе.
 * `null` — подходящего урока по теме пока нет; выдумывать его нельзя.
 */
export const LAB_LESSON: Record<string, string | null> = {
  'vii-1': null,
  'vii-2': null,
  'vii-3': null,
  'vii-4': 'ix-uniform-accel-graphs',
  'vii-5': null,
  'vii-6': 'ix-friction-forces',

  'viii-1': 'x-heat',
  'viii-2': 'x-heat',
  'viii-3': 'x-current-cond',
  'viii-4': 'x-ohm-full',
  'viii-5': null,
  'viii-6': null,
  'viii-7': 'xi-thin-lens',

  'ix-1': null,
  'ix-2': 'ix-uniform-accel-graphs',
  'ix-3': 'ix-circular-acceleration',
  'ix-4': 'ix-hooke-law',
  'ix-5': 'ix-friction-forces',
  'ix-6': 'ix-horizontal-throw',
  'ix-7': 'ix-lever',
  'ix-8': 'ix-blocks',
  'ix-9': 'ix-incline-rule',
  'ix-10': 'ix-buoyant',
  'ix-11': 'ix-momentum',
  'ix-12': 'ix-energy',

  'x-1': 'x-isoprocesses',
  'x-2': 'x-isoprocesses',
  'x-3': 'x-humidity',
  'x-3a': 'x-liquids',
  'x-4': 'x-ohm-full',

  'xi-1': 'xi-pendulums',
  'xi-2': 'xi-pendulums',
  'xi-3': 'xi-pendulums',
  'xi-4': 'xi-grating',
  'xi-5': 'xi-refraction',
  'xi-6': 'xi-thin-lens',
};

export const lessonFor = (labId: string) => LAB_LESSON[labId] ?? null;
