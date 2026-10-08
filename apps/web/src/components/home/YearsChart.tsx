import { useTranslations } from "next-intl";
import { SectionCard } from "./SectionCard";
import { StackedYearBars } from "@/components/charts/StackedYearBars";
import type { OverviewYear } from "@/lib/api/types";

/**
 * "Lançamentos por ano" — últimos 20 anos, o ano corrente tracejado (BR-12).
 * Wrapper fino: o gráfico em si é `StackedYearBars` (compartilhado com a
 * ficha do operador e o Analytics, Fase 7); a legenda vem do namespace
 * `charts`, compartilhado entre as três páginas.
 */
export function YearsChart({ years }: { years: OverviewYear[] }) {
  const t = useTranslations("home.yearsChart");
  const tCharts = useTranslations("charts");

  const sumTotal = years.reduce((acc, y) => acc + y.total, 0);

  return (
    <SectionCard meta={t("sum", { count: sumTotal })} title={t("title")}>
      <StackedYearBars
        legend={{
          success: tCharts("yearsLegend.success"),
          partial: tCharts("yearsLegend.partial"),
          failure: tCharts("yearsLegend.failure"),
          pending: tCharts("yearsLegend.pending"),
        }}
        partialLabel={tCharts("partialYear")}
        years={years}
      />
    </SectionCard>
  );
}
