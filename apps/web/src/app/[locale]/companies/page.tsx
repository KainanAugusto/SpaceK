import { useFormatter, useTranslations } from "next-intl";
import { getTranslations, setRequestLocale } from "next-intl/server";
import { Building2 } from "lucide-react";
import { PageIntro } from "@/components/shell/PageIntro";
import { SourceNotice } from "@/components/data-health/SourceNotice";
import { SampleDeclaration } from "@/components/data-health/SampleDeclaration";
import { Empty } from "@/components/states/Empty";
import { CompanyFilters } from "@/components/companies/CompanyFilters";
import { CompanyList } from "@/components/companies/CompanyList";
import { Pagination } from "@/components/launches/Pagination";
import { formatCountry } from "@/lib/format/country";
import { api } from "@/lib/api/client";
import { buildQueryString, describeActiveFilters, parseCompaniesFilters, toApiParams } from "./filters";

/**
 * Fase 7 — Companies: ranking por atividade (padrão), alternável entre
 * atividade/reliability/total/cadência/momentum. Janela de 10 anos sempre
 * (BR-07) — nunca existe aba all-time aqui.
 */
export default async function CompaniesPage({
  params,
  searchParams,
}: {
  params: Promise<{ locale: string }>;
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  const { locale } = await params;
  setRequestLocale(locale);

  const rawSearchParams = await searchParams;
  const filters = parseCompaniesFilters(rawSearchParams);

  const [providers, facets, t] = await Promise.all([
    api.providers(toApiParams(filters)),
    api.facets(),
    getTranslations("companies"),
  ]);

  const activeFilterLabels = describeActiveFilters(filters, locale, t, formatCountry);

  return (
    <div className="flex flex-col gap-6">
      <SourceNotice meta={providers.meta} />

      <PageIntro description={t("description")} icon={<Building2 className="size-6" />} title={t("title")} />

      <SampleDeclaration includeProviderWindow meta={providers.meta} />
      <GlobalRateNote globalSuccessRate={providers.globalSuccessRate} />

      <CompanyFilters countries={facets.countries} filters={filters} locale={locale} />

      {providers.items.length === 0 ? (
        <Empty activeFilters={activeFilterLabels} clearHref="/companies" />
      ) : (
        <>
          <CompanyList items={providers.items} locale={locale} page={providers.page} />
          <Pagination
            nextHref={
              providers.page < providers.totalPages
                ? `/companies?${buildQueryString(filters, { page: filters.page + 1 })}`
                : null
            }
            page={providers.page}
            prevHref={
              providers.page > 1
                ? `/companies?${buildQueryString(filters, { page: filters.page - 1 })}`
                : null
            }
            total={providers.total}
            totalLabel={t("totalResults", { count: providers.total })}
            totalPages={providers.totalPages}
          />
        </>
      )}
    </div>
  );
}

function GlobalRateNote({ globalSuccessRate }: { globalSuccessRate: number }) {
  const t = useTranslations("companies");
  const format = useFormatter();

  return (
    <p className="text-sm text-muted-foreground">
      {t("globalRate", { value: format.number(globalSuccessRate / 100, "percentOneDecimal") })}
    </p>
  );
}
