import { cn } from "@/lib/utils";
import type { ReactNode } from "react";

/**
 * Entrada suave quando o elemento cruza o viewport, via
 * `animation-timeline: view()` (CSS scroll-driven, nativo — ADR 0013).
 * Puro CSS: sem JS, Server Component.
 *
 * Sem `@supports (animation-timeline: view())` ou com
 * `prefers-reduced-motion: reduce`, o filho renderiza no estado final
 * estático — nunca invisível. Ver globals.css, ".motion-reveal".
 */
export function Reveal({ children, className }: { children: ReactNode; className?: string }) {
  return <div className={cn("motion-reveal", className)}>{children}</div>;
}
