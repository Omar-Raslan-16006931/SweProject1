"use client";

import { motion, type HTMLMotionProps } from "framer-motion";
import { cn } from "@/lib/cn";
import { fadeUp } from "@/lib/motion";

interface CardProps extends HTMLMotionProps<"div"> {
  /** Clickable card: border darkens on hover. */
  hover?: boolean;
}

/**
 * White card with a hairline border. Inside <Stagger> it fades in with the list.
 *
 * <Card className="p-6">...</Card>
 * <Card hover onClick={...}>...</Card>
 */
export function Card({ hover, className, children, ...rest }: CardProps) {
  return (
    <motion.div
      variants={fadeUp}
      className={cn(
        "rounded-2xl border border-line bg-surface",
        hover && "cursor-pointer transition-colors hover:border-ink/15",
        className,
      )}
      {...rest}
    >
      {children}
    </motion.div>
  );
}
