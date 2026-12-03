"use client";

import type { ReactNode } from "react";
import { FadeIn } from "@/components/motion";
import { Container } from "./Container";

/** Centered card used by login / register / change-password. */
export function AuthCard({ title, subtitle, children, footer }: { title: string; subtitle?: string; children: ReactNode; footer?: ReactNode }) {
  return (
    <Container className="flex justify-center py-16 sm:py-24">
      <FadeIn className="w-full max-w-md">
        <div className="rounded-2xl border border-line bg-surface p-8 shadow-soft">
          <h1 className="text-2xl font-semibold tracking-tight">{title}</h1>
          {subtitle && <p className="mt-1.5 text-[15px] text-muted">{subtitle}</p>}
          <div className="mt-7">{children}</div>
        </div>
        {footer && <div className="mt-6 text-center text-[15px] text-muted">{footer}</div>}
      </FadeIn>
    </Container>
  );
}
