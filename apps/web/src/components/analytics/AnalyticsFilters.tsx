"use client";

import { useMemo } from "react";
import type { ReactNode } from "react";
import { useTranslations } from "next-intl";
import { useUrlFilters } from "@/lib/hooks/useUrlFilters";
import { formatCountry } from "@/lib/format/country";
import { hasActiveFilters } from "@/app/[locale]/analytics/filters";
import type { AnalyticsFilters as Filters } from "@/app/[locale]/analytics/filters";
import type { Facets } from "@/lib/api/types";

const SELECT_CLASS =
  "h-11 rounded border border-border bg-background px-2 font-mono text-sm text-foreground focus-visible:border-foreground disabled:opacity-50";

/** Mesmo padrão de `LaunchFilters.tsx` — filtro vive na URL (ADR 0012). */
export function AnalyticsFilters({
  facets,
  filters,
  locale,
}: {
  facets: Facets;
  filters: Filters;
  locale: string;
}) {
  const t = useTranslations("analytics.filters");
  const tState = useTranslations("state");
  const { updateParams, clear, isPending } = useUrlFilters();

  const providers = useMemo(
    () => [...facets.providers].sort((a, b) => a.name.localeCompare(b.name)),
    [facets.providers],
  );
  const rockets = useMemo(
    () => [...facets.rockets].sort((a, b) => a.name.localeCompare(b.name)),
    [facets.rockets],
  );
  const countries = useMemo(
    () =>
      [...facets.countries]
        .map((c) => ({ code: c.code, label: formatCountry(c.code, locale) }))
        .sort((a, b) => a.label.localeCompare(b.label)),
    [facets.countries, locale],
  );
  const orbits = useMemo(() => [...facets.orbits].sort((a, b) => a.name.localeCompare(b.name)), [facets.orbits]);
  const years = useMemo(() => {
    const list: number[] = [];
    for (let year = facets.yearRange.to; year >= facets.yearRange.from; year--) list.push(year);
    return list;
  }, [facets.yearRange]);

  return (
    <fieldset aria-busy={isPending} disabled={isPending} className="flex min-w-0 flex-wrap items-end gap-3 rounded-lg border border-border bg-card p-4">
      <Field label={t("fromYear.label")}>
        <select
          className={SELECT_CLASS}
          onChange={(event) => updateParams({ fromYear: event.target.value || null })}
          value={filters.fromYear ?? ""}
        >
          <option value="">{t("any")}</option>
          {years.filter((year) => filters.toYear === null || year <= filters.toYear).map((year) => (
            <option key={year} value={year}>
              {year}
            </option>
          ))}
        </select>
      </Field>

      <Field label={t("toYear.label")}>
        <select
          className={SELECT_CLASS}
          onChange={(event) => updateParams({ toYear: event.target.value || null })}
          value={filters.toYear ?? ""}
        >
          <option value="">{t("any")}</option>
          {years.filter((year) => filters.fromYear === null || year >= filters.fromYear).map((year) => (
            <option key={year} value={year}>
              {year}
            </option>
          ))}
        </select>
      </Field>

      <Field label={t("provider.label")}>
        <select
          className={SELECT_CLASS + " max-w-40"}
          onChange={(event) => updateParams({ providerId: event.target.value || null })}
          value={filters.providerId ?? ""}
        >
          <option value="">{t("any")}</option>
          {providers.map((provider) => (
            <option key={provider.id} value={provider.id}>
              {provider.name}
            </option>
          ))}
        </select>
      </Field>

      <Field label={t("country.label")}>
        <select
          className={SELECT_CLASS + " max-w-36"}
          onChange={(event) => updateParams({ countryCode: event.target.value || null })}
          value={filters.countryCode ?? ""}
        >
          <option value="">{t("any")}</option>
          {countries.map((country) => (
            <option key={country.code} value={country.code}>
              {country.label}
            </option>
          ))}
        </select>
      </Field>

      <Field label={t("rocket.label")}>
        <select
          className={SELECT_CLASS + " max-w-40"}
          onChange={(event) => updateParams({ rocketConfigId: event.target.value || null })}
          value={filters.rocketConfigId ?? ""}
        >
          <option value="">{t("any")}</option>
          {rockets.map((rocket) => (
            <option key={rocket.id} value={rocket.id}>
              {rocket.name}
            </option>
          ))}
        </select>
      </Field>

      <Field label={t("orbit.label")}>
        <select
          className={SELECT_CLASS + " max-w-36"}
          onChange={(event) => updateParams({ orbitId: event.target.value || null })}
          value={filters.orbitId ?? ""}
        >
          <option value="">{t("any")}</option>
          <option value="none">{t("orbit.unknown")}</option>
          {orbits.map((orbit) => (
            <option key={orbit.id} value={orbit.id}>
              {orbit.name}
            </option>
          ))}
        </select>
      </Field>

      {hasActiveFilters(filters) ? (
        <button
          className="h-11 rounded border border-border px-3 text-sm text-muted-foreground transition-colors hover:text-foreground focus-visible:border-foreground"
          onClick={clear}
          type="button"
        >
          {t("clear")}
        </button>
      ) : null}
      <span aria-live="polite" className="sr-only" role="status">{isPending ? tState("updating") : ""}</span>
    </fieldset>
  );
}

function Field({ label, children }: { label: string; children: ReactNode }) {
  return (
    <label className="flex flex-col gap-1">
      <span className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">{label}</span>
      {children}
    </label>
  );
}
