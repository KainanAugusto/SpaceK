import { cn } from "@/lib/utils";
import type { ReactNode } from "react";

/**
 * Deriva sutil de posição enquanto o elemento atravessa o viewport, via
 * `animation-timeline: scroll()` (ADR 0013). Puro CSS, Server Component.
 *
 * Reservado para o herói da Home — docs/design.md, "Padrões de componente". Não
 * é um wrapper de uso geral: parallax em toda a página é o "site de
 * countdown" que o produto existe para não parecer.
 */
export function Parallax({ children, className }: { children: ReactNode; className?: string }) {
  return <div className={cn("motion-parallax", className)}>{children}</div>;
}
