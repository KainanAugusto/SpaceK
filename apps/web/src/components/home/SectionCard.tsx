import type { ReactNode } from "react";
import { cn } from "@/lib/utils";

/**
 * Shared data surface with a brand heading and optional tabular metadata.
 */
export function SectionCard({
  title,
  meta,
  children,
  className,
}: {
  title: ReactNode;
  meta?: ReactNode;
  children: ReactNode;
  className?: string;
}) {
  return (
    <section className={cn("spacek-panel p-4 sm:p-6", className)}>
      <div className="mb-4 flex flex-wrap items-baseline justify-between gap-x-4 gap-y-1">
        <h2 className="flex items-center gap-2 text-xs font-semibold uppercase tracking-wider text-primary before:h-3 before:w-0.5 before:rounded-full before:bg-primary">
          {title}
        </h2>
        {meta ? <span className="tabular text-xs text-muted-foreground">{meta}</span> : null}
      </div>
      {children}
    </section>
  );
}
