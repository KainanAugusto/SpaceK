import { useFormatter, useTranslations } from "next-intl";
import type { ProviderRanking } from "@/lib/api/types";

/**
 * BR-06 — os três estados de atividade nunca compartilham o mesmo texto.
 * `active`: taxa por mês (ou contagem absoluta se `cadence < 1`, nunca
 * `0,4/mês`). `dormant`/`historical`: `cadence` já vem `null` do servidor —
 * a ficha honesta é a contagem e o pico, nunca uma média forçada.
 */
export function CadenceStat({ stats }: { stats: ProviderRanking }) {
  const t = useTranslations("companies.cadence");
  const format = useFormatter();

  if (stats.activityState === "active") {
    if (stats.cadence !== null && stats.cadence >= 1) {
      return <span className="tabular text-sm">{t("active", { value: format.number(stats.cadence, "oneDecimal") })}</span>;
    }
    return <span className="tabular text-sm">{format.number(stats.launchesTrailing365, "integer")}</span>;
  }

  if (stats.activityState === "dormant") {
    const year = stats.lastLaunch ? new Date(stats.lastLaunch).getUTCFullYear() : null;
    return (
      <span className="tabular text-sm text-muted-foreground">
        {t("dormant", { count: stats.decidedTotal, year: year ?? 0 })}
      </span>
    );
  }

  const from = stats.firstLaunch ? new Date(stats.firstLaunch).getUTCFullYear() : null;
  const to = stats.lastLaunch ? new Date(stats.lastLaunch).getUTCFullYear() : null;
  return (
    <span className="tabular text-sm text-muted-foreground">
      {t("historical", {
        count: stats.decidedTotal,
        from: from ?? 0,
        to: to ?? 0,
        peakCount: stats.peakYearCount ?? 0,
        peakYear: stats.peakYear ?? 0,
      })}
    </span>
  );
}
