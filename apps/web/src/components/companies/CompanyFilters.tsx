"use client";

import { useMemo } from "react";
import { useTranslations } from "next-intl";
import { useUrlFilters } from "@/lib/hooks/useUrlFilters";
import { formatCountry } from "@/lib/format/country";
import type { CompaniesFilters, CompanySort } from "@/app/[locale]/companies/filters";
import type { FacetCountry } from "@/lib/api/types";

const SELECT_CLASS =
  "h-11 rounded border border-border bg-background px-2 font-mono text-sm text-foreground focus-visible:border-foreground disabled:opacity-50";

/** Mesmo padrão de `LaunchFilters.tsx` — filtro vive na URL, sem estado de resultado no cliente (ADR 0012). */
export function CompanyFilters({
  countries,
  filters,
  locale,
}: {
  countries: FacetCountry[];
  filters: CompaniesFilters;
  locale: string;
}) {
  const t = useTranslations("companies.filters");
  const tState = useTranslations("state");
  const { updateParams, clear, isPending } = useUrlFilters({ resetPage: true });

  const countryOptions = useMemo(
    () =>
      [...countries]
        .map((c) => ({ code: c.code, label: formatCountry(c.code, locale) }))
        .sort((a, b) => a.label.localeCompare(b.label)),
    [countries, locale],
  );

  const sortOptions: CompanySort[] = ["activity", "reliability", "total", "cadence", "momentum"];

  return (
    <fieldset aria-busy={isPending} disabled={isPending} className="flex min-w-0 flex-wrap items-end gap-3 rounded-lg border border-border bg-card p-4">
      <label className="flex flex-col gap-1">
        <span className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">
          {t("sort.label")}
        </span>
        <select
          className={SELECT_CLASS}
          onChange={(event) => updateParams({ sort: event.target.value })}
          value={filters.sort}
        >
          {sortOptions.map((option) => (
            <option key={option} value={option}>
              {t(`sort.${option}`)}
            </option>
          ))}
        </select>
      </label>

      <label className="flex flex-col gap-1">
        <span className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">
          {t("country.label")}
        </span>
        <select
          className={SELECT_CLASS}
          onChange={(event) => updateParams({ countryCode: event.target.value || null })}
          value={filters.countryCode ?? ""}
        >
          <option value="">{t("any")}</option>
          {countryOptions.map((country) => (
            <option key={country.code} value={country.code}>
              {country.label}
            </option>
          ))}
        </select>
      </label>
      <span aria-live="polite" className="sr-only" role="status">{isPending ? tState("updating") : ""}</span>
      {filters.countryCode || filters.sort !== "activity" ? <button className="h-11 rounded border border-border px-3 text-sm text-muted-foreground hover:text-foreground" onClick={clear} type="button">{t("clear")}</button> : null}
    </fieldset>
  );
}
