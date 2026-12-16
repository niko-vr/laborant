import { useEffect, useState } from 'react';

/**
 * Laborant motion tokens and rules.
 *
 * The same values are mirrored as CSS custom properties at the top of
 * `motion.css`. Screens use the tokens; they do not add local durations,
 * curves, distances or scales.
 */
export type MotionDurations = { fast: number; base: number; slow: number };
export type MotionEasings = { out: string; inOut: string };
export type MotionDistances = { press: number; nudge: number; enter: number; sheet: number };
export type MotionScales = { press: number; iconPress: number; enter: number; rest: number };
export type MotionTokens = {
  duration: MotionDurations;
  easing: MotionEasings;
  distance: MotionDistances;
  scale: MotionScales;
};

/** Durations in milliseconds. */
export const DURATION: MotionDurations = {
  /** Press, hover, tooltip, small state feedback. */
  fast: 140,
  /** Toasts, modals, tooltip/coach bubbles, screen enter. */
  base: 220,
  /** Bottom sheets and large surfaces only. */
  slow: 320,
};

/** Two easings only. Neither overshoots, so no action bounces. */
export const EASING: MotionEasings = {
  /** Enter and settle. */
  out: 'cubic-bezier(0.22, 1, 0.36, 1)',
  /** Move or leave. */
  inOut: 'cubic-bezier(0.4, 0, 0.2, 1)',
};

/** Distances in pixels. Nothing travels farther than the sheet distance. */
export const DISTANCE: MotionDistances = {
  /** Tactile button press travel. */
  press: 4,
  /** Tooltip, coach bubble and small reveal nudge. */
  nudge: 8,
  /** Screen and panel enter shift. */
  enter: 12,
  /** Bottom sheet enter shift. */
  sheet: 24,
};

/** Scale rules. Values never go above rest (1), so nothing bounces. */
export const SCALE: MotionScales = {
  /** Standard buttons on press. */
  press: 0.97,
  /** Icon-only buttons and round controls on press. */
  iconPress: 0.94,
  /** Modal, toast and tooltip enter scale. */
  enter: 0.98,
  rest: 1,
};

export const MOTION: MotionTokens = {
  duration: DURATION,
  easing: EASING,
  distance: DISTANCE,
  scale: SCALE,
};

const REDUCED_QUERY = '(prefers-reduced-motion: reduce)';

/** Read `prefers-reduced-motion` without React. Safe when there is no window. */
export function prefersReducedMotion(): boolean {
  return typeof window !== 'undefined' && typeof window.matchMedia === 'function'
    ? window.matchMedia(REDUCED_QUERY).matches
    : false;
}

/** Live `prefers-reduced-motion` value. Updates when the OS setting changes. */
export function useReducedMotion(): boolean {
  const [reduced, setReduced] = useState<boolean>(prefersReducedMotion);

  useEffect(() => {
    if (typeof window === 'undefined' || typeof window.matchMedia !== 'function') return;
    const media = window.matchMedia(REDUCED_QUERY);
    const update = () => setReduced(media.matches);
    update();
    if (typeof media.addEventListener === 'function') {
      media.addEventListener('change', update);
      return () => media.removeEventListener('change', update);
    }
    media.addListener(update);
    return () => media.removeListener(update);
  }, []);

  return reduced;
}

/**
 * Return tokens with every motion value turned off when `reduced` is true:
 * zero durations, linear easing, zero distances, rest scale (1).
 */
export function motionTokens(reduced: boolean): MotionTokens {
  if (!reduced) return MOTION;
  return {
    duration: { fast: 0, base: 0, slow: 0 },
    easing: { out: 'linear', inOut: 'linear' },
    distance: { press: 0, nudge: 0, enter: 0, sheet: 0 },
    scale: { press: 1, iconPress: 1, enter: 1, rest: 1 },
  };
}

/** Convenience hook: tokens are already zeroed when reduced motion is on. */
export function useMotion(): { reduced: boolean; tokens: MotionTokens } {
  const reduced = useReducedMotion();
  return { reduced, tokens: motionTokens(reduced) };
}
