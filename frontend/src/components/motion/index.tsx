"use client";

import { motion, type HTMLMotionProps } from "framer-motion";
import { fadeUp, stagger } from "@/lib/motion";

/**
 * Wrap a list: every child <Card> (or <FadeIn>) animates in one after another.
 *
 * <Stagger className="grid gap-4 sm:grid-cols-2">
 *   {items.map((x) => <Card key={x.id}>...</Card>)}
 * </Stagger>
 */
export function Stagger({ children, ...rest }: HTMLMotionProps<"div">) {
  return (
    <motion.div variants={stagger} initial="hidden" animate="show" {...rest}>
      {children}
    </motion.div>
  );
}

/** Fade + slide up any block. Works alone or inside <Stagger>. */
export function FadeIn({ children, ...rest }: HTMLMotionProps<"div">) {
  return (
    <motion.div variants={fadeUp} initial="hidden" animate="show" {...rest}>
      {children}
    </motion.div>
  );
}
export { Reveal } from "./Reveal";
