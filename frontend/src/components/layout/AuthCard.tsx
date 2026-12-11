"use client";

import type { ReactNode } from "react";
import { FadeIn } from "@/components/motion";
import { Container } from "./Container";

/** Centered form used by login / register / change-password. */
export function AuthCard({ title, subtitle, children, footer }: { title: string; subtitle?: string; children: ReactNode; footer?: ReactNode }) {
  return (
    <Container className="flex justify-center py-16 sm:py-24">
      <FadeIn className="w-full max-w-[400px]">
        <h1 className="text-[28px] leading-tight font-medium tracking-[-0.01em]">{title}</h1>
        {subtitle && <p className="mt-2 text-[15px] text-ink-2">{subtitle}</p>}
        <div className="mt-8 rounded-2xl border border-line bg-surface p-6 sm:p-8">{children}</div>
        {footer && <div className="mt-6 text-sm text-ink-2">{footer}</div>}
      </FadeIn>
    </Container>
  );
}
