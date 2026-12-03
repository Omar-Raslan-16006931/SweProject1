"use client";

import { motion, type HTMLMotionProps } from "framer-motion";
import { cn } from "@/lib/cn";
import { fadeUp, spring } from "@/lib/motion";

interface CardProps extends HTMLMotionProps<"div"> {
  /** Lift slightly on hover. Use for clickable cards. */
  hover?: boolean;
}

/**
 * White rounded card with a soft shadow.
 * Inside a <Stagger> list it animates in automatically.
 *
 * <Card className="p-6">...</Card>
 * <Card hover onClick={...}>...</Card>
 */
export function Card({ hover, className, children, ...rest }: CardProps) {
  return (
    <motion.div
      variants={fadeUp}
      whileHover={hover ? { y: -3, boxShadow: "var(--shadow-lift)" } : undefined}
      transition={spring}
      className={cn("rounded-2xl border border-line bg-surface shadow-soft", hover && "cursor-pointer", className)}
      {...rest}
    >
      {children}
    </motion.div>
  );
}
