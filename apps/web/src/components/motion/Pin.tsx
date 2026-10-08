import { cn } from "@/lib/utils";
import type { ReactNode } from "react";

/**
 * Fixa o filho no viewport enquanto o conteúdo ao redor rola — `position:
 * sticky`, suportado em todo lugar, sem `animation-timeline` nenhum. Server
 * Component: o pin em si não precisa de JS. `useActiveStep` (hook separado)
 * é quem rastreia qual afirmação está ativa durante o scroll, para o
 * scrollytelling do Analytics (ADR 0013).
 *
 * `top` é o espaço reservado para o header fixo do shell — sem isso o
 * conteúdo pinado fica atrás da navegação.
 */
export function Pin({ children, className }: { children: ReactNode; className?: string }) {
  return <div className={cn("self-start bg-background md:sticky md:top-24", className)}>{children}</div>;
}
