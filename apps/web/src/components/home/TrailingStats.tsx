import { useFormatter, useTranslations } from "next-intl";
import { SectionCard } from "./SectionCard";
import type { Overview } from "@/lib/api/types";
import { cn } from "@/lib/utils";

/**
 * "Últimos 12 meses" — nunca "ano corrente" (BR-12): em janeiro o ano
 * corrente teria ~15 lançamentos e provavelmente zero falhas.
 */
export function TrailingStats({ stats }: { stats: Overview["trailing12Months"] }) {
  const t = useTranslations("home.trailing12Months");
  const format = useFormatter();

  return (
    <SectionCard title={t("title")}>
      <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-5">
        <Stat label={t("total")} value={format.number(stats.total, "integer")} />
        <Stat label={t("successful")} value={format.number(stats.successCount, "integer")} tone="text-status-success" />
        <Stat label={t("partial")} value={format.number(stats.partialFailureCount, "integer")} tone="text-status-partial" />
        <Stat label={t("failed")} value={format.number(stats.failureCount, "integer")} tone="text-status-failure" />
        {stats.successRate === null ? (
          <Stat label={t("successRate")} value={t("insufficientData")} muted />
        ) : (
          <Stat
            label={t("successRate")}
            value={format.number(stats.successRate / 100, "percentOneDecimal")}
          />
        )}
      </div>
    </SectionCard>
  );
}

function Stat({ label, value, muted, tone }: { label: string; value: string; muted?: boolean; tone?: string }) {
  return (
    <div className="stat-tile flex flex-col gap-2">
      <span className={cn(muted ? "text-lg italic text-muted-foreground" : "tabular text-2xl font-medium", tone)}>
        {value}
      </span>
      <span className="text-xs text-muted-foreground">{label}</span>
    </div>
  );
}
