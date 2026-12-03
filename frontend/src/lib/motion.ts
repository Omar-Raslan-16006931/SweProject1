import type { Transition, Variants } from "framer-motion";

/** Shared Apple-style springs. Use these instead of custom timings so the app feels consistent. */
export const spring: Transition = { type: "spring", stiffness: 380, damping: 32, mass: 0.8 };
export const softSpring: Transition = { type: "spring", stiffness: 220, damping: 28 };

/** Fade + slide up. Use on a page section or a card. */
export const fadeUp: Variants = {
  hidden: { opacity: 0, y: 12 },
  show: { opacity: 1, y: 0, transition: softSpring },
};

/** Parent for lists: children animate one after another. Pair with `fadeUp` on each child. */
export const stagger: Variants = {
  hidden: {},
  show: { transition: { staggerChildren: 0.05 } },
};
