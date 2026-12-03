"use client";

import { motion, type HTMLMotionProps } from "framer-motion";
import { LoaderCircle } from "lucide-react";
import Link from "next/link";
import type { ReactNode } from "react";
import { cn } from "@/lib/cn";
import { spring } from "@/lib/motion";

type Variant = "primary" | "secondary" | "ghost" | "danger";
type Size = "sm" | "md" | "lg";

const variants: Record<Variant, string> = {
  primary: "bg-brand-500 text-white shadow-soft hover:bg-brand-600",
  secondary: "bg-surface text-ink border border-line shadow-soft hover:bg-brand-50",
  ghost: "text-ink hover:bg-brand-50",
  danger: "bg-danger text-white shadow-soft hover:brightness-95",
};

const sizes: Record<Size, string> = {
  sm: "h-9 px-3.5 text-sm gap-1.5",
  md: "h-11 px-5 text-[15px] gap-2",
  lg: "h-13 px-7 text-base gap-2",
};

interface ButtonProps extends Omit<HTMLMotionProps<"button">, "children"> {
  variant?: Variant;
  size?: Size;
  loading?: boolean;
  /** Lucide icon shown before the text, e.g. icon={<Plus size={18} />} */
  icon?: ReactNode;
  children?: ReactNode;
}

/**
 * <Button>Save</Button>
 * <Button variant="secondary" icon={<Plus size={18} />}>Add</Button>
 * <Button loading={saving}>Save</Button>
 */
export function Button({ variant = "primary", size = "md", loading, icon, children, className, disabled, ...rest }: ButtonProps) {
  return (
    <motion.button
      whileHover={disabled || loading ? undefined : { y: -1 }}
      whileTap={disabled || loading ? undefined : { scale: 0.97 }}
      transition={spring}
      disabled={disabled || loading}
      className={cn(
        "inline-flex items-center justify-center rounded-xl font-medium transition-colors select-none",
        "disabled:opacity-50 disabled:cursor-not-allowed cursor-pointer",
        variants[variant],
        sizes[size],
        className,
      )}
      {...rest}
    >
      {loading ? <LoaderCircle size={18} className="animate-spin" /> : icon}
      {children}
    </motion.button>
  );
}

/** Same look as Button but navigates: <ButtonLink href="/blog/new">New post</ButtonLink> */
export function ButtonLink({
  href,
  variant = "primary",
  size = "md",
  icon,
  children,
  className,
}: {
  href: string;
  variant?: Variant;
  size?: Size;
  icon?: ReactNode;
  children: ReactNode;
  className?: string;
}) {
  return (
    <motion.span whileHover={{ y: -1 }} whileTap={{ scale: 0.97 }} transition={spring} className="inline-flex">
      <Link
        href={href}
        className={cn("inline-flex items-center justify-center rounded-xl font-medium transition-colors", variants[variant], sizes[size], className)}
      >
        {icon}
        {children}
      </Link>
    </motion.span>
  );
}
