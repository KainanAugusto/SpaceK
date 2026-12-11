import { useTranslations } from "next-intl";
import { STATUS_COLOR_KIND, STATUS_DOT_CLASS } from "@/lib/launch-status";
import { cn } from "@/lib/utils";
import type { LaunchStatus } from "@/lib/api/types";

/**
 * docs/design.md, "Padrões de componente": pip circular de 8px na cor do estado,
 * NUNCA sozinho — sempre com o rótulo por extenso ao lado (regra 7 de
 * honestidade de dataviz, docs/06-frontend.md). `in_flight` não tem cor
 * própria: pulso monocromático, não uma quinta cor.
 */
export function StatusPip({ status, className }: { status: LaunchStatus; className?: string }) {
  const t = useTranslations("launchStatus");
  const kind = STATUS_COLOR_KIND[status];

  return (
    <span className={cn("inline-flex items-center gap-1.5", className)}>
      {kind === "none" ? (
        <span aria-hidden className="relative flex size-2 shrink-0">
          <span className="absolute inline-flex size-full animate-ping rounded-full bg-foreground/50" />
          <span className="relative inline-flex size-2 rounded-full bg-foreground" />
        </span>
      ) : (
        <span aria-hidden className={cn("size-2 shrink-0 rounded-full", STATUS_DOT_CLASS[kind])} />
      )}
      <span>{t(status)}</span>
    </span>
  );
}
