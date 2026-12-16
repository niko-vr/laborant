# Laborant motion system

One motion language for every Laborant screen. The source of truth is
`laborant/src/motion.ts`; `laborant/src/motion.css` mirrors the values as
`--dur-*`, `--ease-*`, `--press-*`, `--nudge-*`, `--enter-*` and `--sheet-*`
and is imported after `styles.css` in `src/main.tsx`.
Screens use the tokens and do not add local durations, easings, travel
distances or scales.

## Findings from edtech and motion guidelines

1. **PhET: immediate visual feedback follows every touch.** Their interview
   research found that students learn best when each self-directed interaction
   produces real-time, visible change, not a decorative animation.
   [A Study of Interface Design for Educational Simulations, Part II](https://phet.colorado.edu/publications/archive/PhET%20interview%20Paper%20Part%20II.htm)
2. **PhET: pressed state and focus are part of the control.** Toggle buttons
   have a visible pressed look, and keyboard/switch navigation shows one bright,
   persistent focus highlight.
   [PhET Style Guide: Toggle Buttons](https://phetsims.github.io/binder),
   [PhET Inclusive Design: Features](https://phetsims.colorado.edu/en/inclusive-design/features)
3. **Labster: accessibility mode is a first-class way to play.** Accessible
   simulations are playable by keyboard and screen reader, and animations get
   text descriptions instead of being the only carrier of meaning.
   [Labster Accessibility](https://www.labster.com/accessibility)
4. **Labster: guidance arrives at the moment of need.** Their hint system
   nudges a stuck student and marks success or failure immediately.
   [Labster UX upgrade](https://www.labster.com/news/ux-upgrade-april-2023),
   [How Labster uses research](https://www.labster.com/blog/research-story)
5. **Algodoo: direct manipulation is the motion.** Objects are dragged, tilted
   and thrown directly under the pointer; tooltips explain tools on hover.
   [What is Algodoo](https://www.algodoo.com/what-is-it),
   [Algodoo FAQ](https://www.algodoo.com/faq)
6. **Material 3: reduced-motion users get subtle fades, not slides or scales.**
   Transitions follow the system setting; parallax and shape morphing are
   disabled. Their legacy tokens use 250 ms to enter and 200 ms to exit.
   [Applying transitions](https://m3.material.io/styles/motion/transitions/applying-transitions),
   [Easing and duration tokens](https://m3.material.io/styles/motion/easing-and-duration/tokens-specs)
7. **Apple HIG: feedback motion is brief, precise and optional.** Motion must
   follow the gesture and must not be the only signal. Reduce Motion replaces
   axis moves with fades and tightens springs.
   [Apple HIG: Motion](https://developer.apple.com/design/human-interface-guidelines/motion),
   [Apple HIG: Accessibility](https://developer.apple.com/design/human-interface-guidelines/accessibility)
8. **NN/g: most UI motion belongs in 100–500 ms, and simple feedback around
   100 ms.** Animations are more often too long than too short; use the
   shortest time that is not jarring.
   [Executing UX Animations: Duration and Motion Characteristics](https://www.nngroup.com/articles/animation-duration)

## Tokens

| Token | Value | Use |
| --- | --- | --- |
| `--dur-fast` / `DURATION.fast` | **140 ms** | press, hover, tooltip, small state change |
| `--dur-base` / `DURATION.base` | **220 ms** | toast, modal fade, coach bubble, screen enter |
| `--dur-slow` / `DURATION.slow` | **320 ms** | bottom sheet, large surface resize |
| `--ease-out` / `EASING.out` | **`cubic-bezier(0.22, 1, 0.36, 1)`** | enter and settle: quick start, soft stop |
| `--ease-in-out` / `EASING.inOut` | **`cubic-bezier(0.4, 0, 0.2, 1)`** | move, resize or leave |

Why these values: `140` is inside the requested 120–150 ms band, `220` inside
200–250 ms, `320` inside 300–350 ms. Both curves stay at or below `1.0`, so
nothing overshoots and serious actions never bounce.

## Distance and scale rules

| Rule | Value | Applies to |
| --- | --- | --- |
| Press travel | **4 px**, scale **0.97** (icon controls **0.94**) | every button and tappable row |
| Nudge | **8 px** | tooltip, coach bubble, small reveal |
| Enter | **12 px**, scale **0.98** | screen, panel, toast |
| Sheet | **24 px** | bottom sheet modal |
| Maximum travel | **24 px** | nothing slides farther |
| Rest scale | **1.0** | never scale above rest |

- Every move is paired with a fade. No full-height slides, no parallax, no
  shape morphing.
- Touch feedback is always visible: a real scale or shade on `:active`, not
  hover only. With reduced motion the scale and travel go to zero but the
  brightness shade stays.
- Exits are not slower than enters. Use the same tokens; prefer `--dur-fast`
  for small elements.

## Focus rings

- `3px solid var(--volt)` with `2px` offset on buttons, links, inputs,
  textareas, selects, summaries and `[tabindex]` controls.
- Focus rings appear **instantly** and never transition.
- The SVG `.handle` keeps its own ring stroke but uses the same bright focus
  color.

## Reduced motion

- `useReducedMotion()` returns the live `prefers-reduced-motion` value.
- `useMotion()` returns tokens with duration `0`, easing `linear`, distance
  `0` and scale `1` when reduced motion is on.
- The CSS media query sets all duration and distance tokens to `0`, all scales
  to `1`, makes transitions and animations instant, stops `.wire-flow`, and
  leaves `.scan` as a static bar in the middle.
- Press shade (`brightness`) remains so touch feedback never disappears.

## Shared component coverage

- **Buttons:** `.btn` (including `.ghost`, `.ok`, `.small`), `.icon-btn`,
  `.grade`, `.row`, `.seg button`, `.chip-row button`, `.side-item`,
  `.student-card`, `.quiz-option`, `.story-controls .ctl`, `.tray-fold`,
  `.witness-line`, `.ask-open`, `.ask-close`, `.coach-ask`, `.coach-hide`,
  `.tray-fold-close`, `.tray-item > .tray-plus`.
- **Toast:** `.hint-toast` enters with `toast-in` at `--dur-base`: 8 px nudge
  and `0.98` scale plus fade.
- **Modals:** `.sheet` enters at `--dur-slow` from 24 px with fade; `.scrim`
  fades at `--dur-base`; `.teacher-detail` uses `--dur-base`.
- **Tooltips:** `.coach` uses `--dur-base`, 8 px nudge, `0.98` scale.
  `[data-tooltip]` uses `--dur-fast`, 8 px nudge, hover/focus only, and is
  hidden on touch. Applied to the grade buttons in the shared sidebar.
- **Focus:** global `:focus-visible` ring, input focus ring, white ring on dark
  toast.

## Motion removed or tightened

- Overshoot curves removed from `.coach` (was `1.3`) and `.note` (was `1.1`).
  Both remaining curves are non-overshooting. The bench key switch still has
  its own inline transition and is left for the bench owner.
- Full-height sheet slide replaced by 24 px + fade. Note rise reduced from
  40 px to 12 px. Drop motion reduced from 16 px to 12 px. Screen slide
  reduced from 28 px to 12 px.
- No single transition over 400 ms remains. `.wire-flow` (current) and `.scan`
  (photo check) are state indicators, not transitions; both stop under reduced
  motion. No scroll-triggered reading animations were found.
- Drag objects never get a CSS transition while moving; animate only after
  release. No animation blocks the user while dragging.

## Checklist for screen agents

1. Use `var(--dur-*)`, `var(--ease-*)`, `var(--enter-distance)`,
   `var(--nudge-distance)` or `useMotion()`; never hard-code a timing.
2. Use only the two easings. No springs or bounces on done, reset, submit or
   delete.
3. Nothing longer than `--dur-slow` (320 ms). Exit is not slower than enter.
4. Enter from the nearest edge with a fade. Maximum travel is 24 px.
5. Dragged objects follow the pointer with no transition; animate on release.
6. Do not add scroll-triggered motion that delays reading. Reveal on user
   action.
7. Focus rings appear instantly; do not animate them.
8. Run motion in JS only through `useMotion()` so reduced motion turns it off.
