"use client";

import { useEffect, useId, useMemo, useState } from "react";
import type { ReactNode } from "react";
import { useTranslations } from "next-intl";
import { useUrlFilters } from "@/lib/hooks/useUrlFilters";
import { formatCountry } from "@/lib/format/country";
import { cn } from "@/lib/utils";
import { hasActiveFilters } from "@/app/[locale]/launches/filters";
import type { LaunchesFilters } from "@/app/[locale]/launches/filters";
import type { Facets } from "@/lib/api/types";

const SELECT_CLASS =
  "h-11 rounded border border-border bg-background px-2 font-mono text-sm text-foreground focus-visible:border-foreground disabled:opacity-50";

/**
 * Todo filtro vive na URL (docs/06-frontend.md) — este componente nunca guarda
 * o resultado filtrado em estado próprio, só reescreve `searchParams` e deixa
 * o Server Component pai (`page.tsx`) buscar de novo. Sem TanStack Query,
 * por decisão do projeto (ADR 0012).
 */
export function LaunchFilters({
  facets,
  filters,
  locale,
}: {
  facets: Facets;
  filters: LaunchesFilters;
  locale: string;
}) {
  const t = useTranslations("launches.filters");
  const tState = useTranslations("state");
  const { updateParams, clear, isPending } = useUrlFilters({ resetPage: true });
  const searchHintId = useId();
  const [draft, setDraft] = useState({ value: filters.q ?? "", source: filters.q });
  // Browser Back updates the source without overwriting an in-progress draft on unrelated filters.
  const searchValue = draft.source === filters.q ? draft.value : (filters.q ?? "");

  // Busca debatida: só sai para a URL 400ms depois da última tecla, e nunca
  // com menos de 2 caracteres — a API rejeita `q` curto com 400.
  useEffect(() => {
    const trimmed = searchValue.trim();
    if (trimmed === (filters.q ?? "")) return;
    const id = setTimeout(() => {
      if (trimmed.length === 0 || trimmed.length >= 2) updateParams({ q: trimmed || null });
    }, 400);
    return () => clearTimeout(id);
  }, [searchValue, filters.q, updateParams]);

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
        .map((c) => ({ ...c, label: formatCountry(c.code, locale) }))
        .sort((a, b) => a.label.localeCompare(b.label)),
    [facets.countries, locale],
  );
  const orbits = useMemo(
    () => [...facets.orbits].sort((a, b) => a.name.localeCompare(b.name)),
    [facets.orbits],
  );
  const years = useMemo(() => {
    const list: number[] = [];
    const lastAllowedYear = Math.min(facets.yearRange.to, new Date().getUTCFullYear() + 5);
    for (let year = lastAllowedYear; year >= facets.yearRange.from; year--) list.push(year);
    return list;
  }, [facets.yearRange]);

  const hasActive = hasActiveFilters(filters) || searchValue.length > 0;

  return (
    <fieldset aria-busy={isPending} disabled={isPending} className="flex min-w-0 flex-wrap items-end gap-3 rounded-lg border border-border bg-card p-4">
      <Field label={t("search.label")}>
        <input
          className={cn(SELECT_CLASS, "w-48")}
          aria-describedby={searchHintId}
          onChange={(event) => setDraft({ value: event.target.value, source: filters.q })}
          placeholder={t("search.placeholder")}
          type="search"
          maxLength={200}
          value={searchValue}
        />
        <span className="text-xs text-muted-foreground" id={searchHintId}>{t("search.hint")}</span>
      </Field>

      <Field label={t("year.label")}>
        <select
          className={SELECT_CLASS}
          onChange={(event) => updateParams({ year: event.target.value || null })}
          value={filters.year ?? ""}
        >
          <option value="">{t("any")}</option>
          {years.map((year) => (
            <option key={year} value={year}>
              {year}
            </option>
          ))}
        </select>
      </Field>

      <Field label={t("provider.label")}>
        <select
          className={cn(SELECT_CLASS, "max-w-40")}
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
          className={cn(SELECT_CLASS, "max-w-36")}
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
          className={cn(SELECT_CLASS, "max-w-40")}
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
          className={cn(SELECT_CLASS, "max-w-36")}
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

      <Field label={t("status.label")}>
        <select
          className={SELECT_CLASS}
          onChange={(event) => updateParams({ status: event.target.value || null, outcome: null })}
          value={filters.status ?? ""}
        >
          <option value="">{t("any")}</option>
          {facets.statuses.map((status) => (
            <StatusOption key={status} status={status} />
          ))}
        </select>
      </Field>

      <Field label={t("outcome.label")}>
        <select
          className={SELECT_CLASS}
          disabled={Boolean(filters.status)}
          onChange={(event) => updateParams({ outcome: event.target.value || null, status: null })}
          value={filters.status ? "" : (filters.outcome ?? "")}
        >
          <option value="">{t("any")}</option>
          <option value="decided">{t("outcome.decided")}</option>
          <option value="pending">{t("outcome.pending")}</option>
        </select>
      </Field>

      {hasActive ? (
        <button
          className="h-11 rounded border border-border px-3 text-sm text-muted-foreground transition-colors hover:text-foreground focus-visible:border-foreground"
          onClick={() => {
            setDraft({ value: "", source: filters.q });
            clear();
          }}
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
      <span className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">
        {label}
      </span>
      {children}
    </label>
  );
}

function StatusOption({ status }: { status: Facets["statuses"][number] }) {
  const t = useTranslations("launchStatus");
  return <option value={status}>{t(status)}</option>;
}
