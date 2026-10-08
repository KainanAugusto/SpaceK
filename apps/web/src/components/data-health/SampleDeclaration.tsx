import { useFormatter, useTranslations } from "next-intl";
import { cn } from "@/lib/utils";
import type { ResponseMeta } from "@/lib/api/types";

/**
 * BR-13 — declaração de amostra. **Visível, não em tooltip.** É o que
 * transforma "7.964 lançamentos" de número solto em afirmação auditável:
 * corpus size, temporal scope and precise synchronization timestamp.
 *
 * `includeProviderWindow` só onde há ranking de operador na tela — repetir o
 * aviso da janela de 10 anos numa página que não ranqueia ninguém é ruído.
 */
export function SampleDeclaration({
  meta,
  includeProviderWindow = false,
  className,
}: {
  meta: ResponseMeta;
  includeProviderWindow?: boolean;
  className?: string;
}) {
  const t = useTranslations("dataHealth.sample");
  const format = useFormatter();

  const { coverage } = meta;
  const fromYear = coverage.fromNet ? new Date(coverage.fromNet).getUTCFullYear() : null;
  const toYear = coverage.toNet ? new Date(coverage.toNet).getUTCFullYear() : null;

  return (
    <p className={cn("text-sm text-muted-foreground", className)}>
      {fromYear !== null && toYear !== null
        ? t("coverage", { count: coverage.launchCount, from: fromYear, to: toYear })
        : null}{" "}
      {includeProviderWindow ? t("providerWindow") : null}{" "}
      {meta.lastSyncedAt
        ? t("freshness", { date: format.dateTime(new Date(meta.lastSyncedAt), { dateStyle: "medium", timeStyle: "short", timeZone: "UTC" }) })
        : null}{" "}
      {/* Cobertura parcial é fato do produto enquanto o backfill não fecha —
          esconder isso seria afirmar um corpus que não temos. */}
      {!coverage.isComplete ? (
        <span className="text-foreground/70">{t("incomplete")}</span>
      ) : null}
    </p>
  );
}

/** BR-13 — o denominador filtrado que todo endpoint agregado devolve e a UI é OBRIGADA a exibir. */
export function ScopeDeclaration({
  launchCount,
  className,
}: {
  launchCount: number;
  className?: string;
}) {
  const t = useTranslations("dataHealth.scope");

  return (
    <p className={cn("text-sm text-muted-foreground tabular", className)}>
      {t("value", { count: launchCount })}
    </p>
  );
}
