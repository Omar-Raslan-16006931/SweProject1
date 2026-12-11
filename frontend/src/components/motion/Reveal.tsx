"use client";

import { motion, type HTMLMotionProps } from "framer-motion";
import { softSpring } from "@/lib/motion";

/** Fades a section in once when it scrolls into view. */
export function Reveal({ children, ...rest }: HTMLMotionProps<"div">) {
  return (
    <motion.div initial={{ opacity: 0, y: 12 }} whileInView={{ opacity: 1, y: 0 }} viewport={{ once: true, margin: "-80px" }} transition={softSpring} {...rest}>
      {children}
    </motion.div>
  );
}
