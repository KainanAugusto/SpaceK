import type { ReactNode } from "react";
import { cn } from "@/lib/utils";

/**
 * design.md, "Padrões de componente" → "Card de dado": borda de 1px (nível 1
 * de elevação, nunca sombra), cabeçalho com `label-caps` + meta opcional
 * alinhada à direita em `data-md`.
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
    <section className={cn("rounded-lg border border-border p-4 sm:p-6", className)}>
      <div className="mb-4 flex flex-wrap items-baseline justify-between gap-x-4 gap-y-1">
        <h2 className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">
          {title}
        </h2>
        {meta ? <span className="tabular text-xs text-muted-foreground">{meta}</span> : null}
      </div>
      {children}
    </section>
  );
}
