import { getTranslations, setRequestLocale } from "next-intl/server";
import { Rocket } from "lucide-react";
import { PageIntro } from "@/components/shell/PageIntro";
import { Empty } from "@/components/states/Empty";
import { SourceNotice } from "@/components/data-health/SourceNotice";
import { LaunchFilters } from "@/components/launches/LaunchFilters";
import { LaunchTable } from "@/components/launches/LaunchTable";
import { Pagination } from "@/components/launches/Pagination";
import { api } from "@/lib/api/client";
import { buildQueryString, describeActiveFilters, parseLaunchesFilters, toApiParams } from "./filters";

/**
 * Fase 6.4 — Launches: tabela filtrável, estado de filtro na URL (ADR 0012),
 * 25 por página. Coluna de data honesta sobre precisão via `LaunchDate`
 * (BR-08) — nunca uma data inventada para um lançamento de precisão anual.
 */
export default async function LaunchesPage({
  params,
  searchParams,
}: {
  params: Promise<{ locale: string }>;
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  const { locale } = await params;
  setRequestLocale(locale);

  const rawSearchParams = await searchParams;
  const filters = parseLaunchesFilters(rawSearchParams);

  const [facets, launches, t, tStatus] = await Promise.all([
    api.facets(),
    api.launches(toApiParams(filters)),
    getTranslations("launches"),
    getTranslations("launchStatus"),
  ]);

  const activeFilterLabels = describeActiveFilters(filters, facets, t, tStatus, locale);

  return (
    <div className="flex flex-col gap-6">
      <SourceNotice meta={launches.meta} />

      <PageIntro description={t("description")} icon={<Rocket className="size-6" />} title={t("title")} />

      <LaunchFilters facets={facets} filters={filters} locale={locale} />

      {launches.items.length === 0 ? (
        <Empty activeFilters={activeFilterLabels} clearHref="/launches" />
      ) : (
        <>
          <LaunchTable items={launches.items} locale={locale} />
          <Pagination
            nextHref={
              launches.page < launches.totalPages
                ? `/launches?${buildQueryString(filters, { page: filters.page + 1 })}`
                : null
            }
            page={launches.page}
            prevHref={
              launches.page > 1
                ? `/launches?${buildQueryString(filters, { page: filters.page - 1 })}`
                : null
            }
            total={launches.total}
            totalLabel={t("pagination.totalResults", { count: launches.total })}
            totalPages={launches.totalPages}
          />
        </>
      )}
    </div>
  );
}
