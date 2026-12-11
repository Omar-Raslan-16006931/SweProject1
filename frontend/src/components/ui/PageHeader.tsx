import type { ReactNode } from "react";

/** Page title row: <PageHeader title="Blog" subtitle="Stories from travelers" action={<ButtonLink ...>} /> */
export function PageHeader({ title, subtitle, action }: { title: string; subtitle?: string; action?: ReactNode }) {
  return (
    <div className="mb-8 flex flex-wrap items-end justify-between gap-4">
      <div>
        <h1 className="text-[28px] leading-tight font-medium tracking-[-0.01em]">{title}</h1>
        {subtitle && <p className="mt-2 text-[15px] text-ink-2">{subtitle}</p>}
      </div>
      {action}
    </div>
  );
}
