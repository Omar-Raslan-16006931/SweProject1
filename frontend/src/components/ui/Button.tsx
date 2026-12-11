"use client";

import { motion, type HTMLMotionProps } from "framer-motion";
import { LoaderCircle } from "lucide-react";
import Link from "next/link";
import type { ReactNode } from "react";
import { cn } from "@/lib/cn";
import { quick } from "@/lib/motion";

type Variant = "primary" | "secondary" | "ghost" | "danger";
type Size = "sm" | "md" | "lg";

const variants: Record<Variant, string> = {
  primary: "bg-brand-600 text-white shadow-[0_1px_2px_rgb(16_24_40/0.18),inset_0_1px_0_rgb(255_255_255/0.14)] hover:bg-brand-700",
  secondary: "bg-surface text-ink border border-ink/12 shadow-soft hover:bg-raised",
  ghost: "text-ink-2 hover:bg-raised hover:text-ink",
  danger: "bg-danger text-white shadow-[0_1px_2px_rgb(16_24_40/0.18)] hover:bg-red-700",
};

const sizes: Record<Size, string> = {
  sm: "h-9 px-4 text-sm gap-2",
  md: "h-11 px-5 text-[15px] gap-2",
  lg: "h-12 px-6 text-[15px] gap-2",
};

const base =
  "inline-flex items-center justify-center rounded-[10px] font-medium whitespace-nowrap select-none cursor-pointer " +
  "transition-colors disabled:opacity-50 disabled:cursor-not-allowed";

interface ButtonProps extends Omit<HTMLMotionProps<"button">, "children"> {
  variant?: Variant;
  size?: Size;
  loading?: boolean;
  /** Lucide icon before the text, e.g. icon={<Plus size={16} strokeWidth={1.5} />} */
  icon?: ReactNode;
  children?: ReactNode;
}

/**
 * <Button>Save</Button>
 * <Button variant="secondary" icon={<Plus size={16} strokeWidth={1.5} />}>Add</Button>
 * <Button loading={saving}>Save</Button>
 */
export function Button({ variant = "primary", size = "md", loading, icon, children, className, disabled, ...rest }: ButtonProps) {
  const inactive = disabled || loading;
  return (
    <motion.button
      whileTap={inactive ? undefined : { scale: 0.98 }}
      transition={quick}
      disabled={inactive}
      className={cn(base, variants[variant], sizes[size], className)}
      {...rest}
    >
      {loading ? <LoaderCircle size={16} strokeWidth={1.5} className="animate-spin" /> : icon}
      {children}
    </motion.button>
  );
}

/** Same look as Button but navigates: <ButtonLink href="/blog/new">New post</ButtonLink> */
export function ButtonLink({ href, variant = "primary", size = "md", icon, children, className }: { href: string; variant?: Variant; size?: Size; icon?: ReactNode; children: ReactNode; className?: string }) {
  return (
    <motion.span whileTap={{ scale: 0.98 }} transition={quick} className="inline-flex">
      <Link href={href} className={cn(base, variants[variant], sizes[size], className)}>
        {icon}
        {children}
      </Link>
    </motion.span>
  );
}
