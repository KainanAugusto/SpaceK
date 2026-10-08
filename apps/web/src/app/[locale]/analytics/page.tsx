import { getFormatter, getTranslations, setRequestLocale } from "next-intl/server";
import { ChartNoAxesCombined } from "lucide-react";
import { PageIntro } from "@/components/shell/PageIntro";
import { SourceNotice } from "@/components/data-health/SourceNotice";
import { SampleDeclaration, ScopeDeclaration } from "@/components/data-health/SampleDeclaration";
import { Empty } from "@/components/states/Empty";
import { AnalyticsFilters } from "@/components/analytics/AnalyticsFilters";
import { YearsScrollytelling } from "@/components/analytics/YearsScrollytelling";
import { CategoryBreakdown } from "@/components/charts/CategoryBreakdown";
import { ProviderComparisonBars } from "@/components/charts/ProviderComparisonBars";
import { Reveal } from "@/components/motion/Reveal";
import { ScrollProgress } from "@/components/motion/ScrollProgress";
import { api } from "@/lib/api/client";
import { describeActiveFilters, parseAnalyticsFilters, toApiParams } from "./filters";

/**
 * Analytics (Fase 7) — a página de maior ambição visual, primeira
 * consumidora real de `Pin` + `useActiveStep` (scrollytelling reservado
 * desde a ADR 0013). Três gráficos, cada um com `scope.launchCount` visível
 * (regra 3 de honestidade de dataviz) e uma frase de uma linha verdadeira no
 * dado (regra 6) — computada a partir de números que a API já devolve,
 * nunca uma métrica recalculada.
 */
export default async function AnalyticsPage({
  params,
  searchParams,
}: {
  params: Promise<{ locale: string }>;
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  const { locale } = await params;
  setRequestLocale(locale);

  const rawSearchParams = await searchParams;
  const filters = parseAnalyticsFilters(rawSearchParams);
  const apiParams = toApiParams(filters);

  const [years, orbits, providers, facets, t, tCharts, format] = await Promise.all([
    api.analyticsYears(apiParams),
    api.analyticsOrbits(apiParams),
    api.analyticsProviders({ ...apiParams, limit: 15 }),
    api.facets(),
    getTranslations("analytics"),
    getTranslations("charts"),
    getFormatter(),
  ]);

  const activeFilterLabels = describeActiveFilters(filters, facets, locale, t);

  if (years.scope.launchCount === 0) {
    return (
      <div className="flex flex-col gap-6">
        <SourceNotice meta={years.meta} />
        <PageIntro description={t("description")} icon={<ChartNoAxesCombined className="size-6" />} title={t("title")} />
        <AnalyticsFilters facets={facets} filters={filters} locale={locale} />
        <Empty activeFilters={activeFilterLabels} clearHref="/analytics" />
      </div>
    );
  }

  const peakYear = years.years.reduce((best, y) => (y.total > (best?.total ?? -1) ? y : best), years.years[0]);
  const topOrbit = [...orbits.orbits].sort((a, b) => b.sharePct - a.sharePct)[0];
  const rankedProviders = [...providers.providers].sort(
    (a, b) => (b.reliability ?? -1) - (a.reliability ?? -1),
  );
  const topProvider = rankedProviders.find((p) => p.reliability !== null);

  return (
    <div className="flex flex-col gap-8">
      <ScrollProgress />
      <SourceNotice meta={years.meta} />

      <PageIntro description={t("description")} icon={<ChartNoAxesCombined className="size-6" />} title={t("title")} />
      <SampleDeclaration meta={years.meta} />

      <AnalyticsFilters facets={facets} filters={filters} locale={locale} />

      <section className="flex flex-col gap-4">
        <div>
          <h2 className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">
            {t("years.title")}
          </h2>
          {peakYear ? (
            <p className="mt-1 text-sm text-muted-foreground">
              {t("years.claim", { year: peakYear.year, count: peakYear.total })}
            </p>
          ) : null}
        </div>
        <YearsScrollytelling
          legend={{
            success: tCharts("yearsLegend.success"),
            partial: tCharts("yearsLegend.partial"),
            failure: tCharts("yearsLegend.failure"),
            pending: tCharts("yearsLegend.pending"),
          }}
          partialLabel={tCharts("partialYear")}
          years={years.years}
        />
        <ScopeDeclaration launchCount={years.scope.launchCount} />
      </section>

      <Reveal>
        <section className="spacek-panel flex flex-col gap-4 p-4 sm:p-6">
          <div>
            <h2 className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">
              {t("orbits.title")}
            </h2>
            {topOrbit ? (
              <p className="mt-1 text-sm text-muted-foreground">
                {t("orbits.claim", {
                  name: topOrbit.orbit.name,
                  sharePct: format.number(topOrbit.sharePct / 100, "percentOneDecimal"),
                })}
              </p>
            ) : null}
          </div>
          <CategoryBreakdown
            items={orbits.orbits.map((o) => ({ label: o.orbit.name, count: o.launchCount, sharePct: o.sharePct }))}
            otherLabel={(count, typesCount) => t("orbits.other", { count, typesCount })}
            unknown={
              orbits.unknownCount > 0
                ? { count: orbits.unknownCount, sharePct: (orbits.unknownCount / orbits.total) * 100 }
                : null
            }
            unknownLabel={t("orbits.unknown")}
          />
          <ScopeDeclaration launchCount={orbits.scope.launchCount} />
        </section>
      </Reveal>

      <Reveal>
        <section className="spacek-panel flex flex-col gap-4 p-4 sm:p-6">
          <div>
            <h2 className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">
              {t("providers.title")}
            </h2>
            <p className="mt-1 text-sm text-muted-foreground">
              {topProvider
                ? t("providers.claim", {
                    name: topProvider.provider.name,
                    reliability: format.number((topProvider.reliability ?? 0) / 100, "percentOneDecimal"),
                  })
                : t("providers.claimNone")}
            </p>
          </div>
          <ProviderComparisonBars
            insufficientLabel={t("providers.insufficientHistory")}
            items={rankedProviders.map((p) => ({
              name: p.provider.name,
              reliability: p.reliability,
              successCount: p.successCount,
              decidedTotal: p.decidedTotal,
            }))}
          />
          <p className="text-xs leading-relaxed text-muted-foreground">{t("providers.windowNote")}</p>
          <ScopeDeclaration launchCount={providers.scope.launchCount} />
        </section>
      </Reveal>
    </div>
  );
}
