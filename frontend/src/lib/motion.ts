import type { Transition, Variants } from "framer-motion";

/** One easing curve for the whole app. */
export const ease = [0.22, 1, 0.36, 1] as const;

/** Hover / press / toggles. */
export const quick: Transition = { duration: 0.16, ease };
/** Menus, popovers, sliding indicators. */
export const spring: Transition = { duration: 0.22, ease };
/** Things entering the screen. */
export const softSpring: Transition = { duration: 0.4, ease };

/** Fade + rise 8px. Use on a page section or a card. */
export const fadeUp: Variants = {
  hidden: { opacity: 0, y: 8 },
  show: { opacity: 1, y: 0, transition: softSpring },
};

/** Parent for lists: children enter 50ms apart. Pair with `fadeUp` on each child. */
export const stagger: Variants = {
  hidden: {},
  show: { transition: { staggerChildren: 0.05 } },
};
