import { readScalar, readInteger, readCountry } from "@/lib/format/query";
import type { RawSearchParams } from "@/lib/format/query";
import type { QueryParams } from "@/lib/api/client";
import { formatCountry } from "@/lib/format/country";
import type { Facets } from "@/lib/api/types";

/**
 * Mesmos filtros nos três endpoints (`/analytics/years|orbits|providers`,
 * docs/04-api.md: "Mesmos filtros"). `fromYear`/`toYear` são um INTERVALO —
 * diferente do `year` único de Launches. Sem `status`: a API de analytics
 * não tem esse parâmetro, e filtrar por status não faz sentido numa tela
 * cujo próprio gráfico já decompõe por resultado.
 */
export interface AnalyticsFilters {
  fromYear: number | null;
  toYear: number | null;
  providerId: number | null;
  countryCode: string | null;
  rocketConfigId: number | null;
  orbitId: number | "none" | null;
}

export function parseAnalyticsFilters(raw: RawSearchParams): AnalyticsFilters {
  const orbitRaw = readScalar(raw, "orbitId");
  const fromYear = readInteger(raw, "fromYear");
  const toYear = readInteger(raw, "toYear");
  return {
    fromYear: fromYear !== null && toYear !== null && fromYear > toYear ? toYear : fromYear,
    toYear: fromYear !== null && toYear !== null && fromYear > toYear ? fromYear : toYear,
    providerId: readInteger(raw, "providerId"),
    countryCode: readCountry(raw),
    rocketConfigId: readInteger(raw, "rocketConfigId"),
    orbitId: orbitRaw === "none" ? "none" : (readInteger(raw, "orbitId") ?? null),
  };
}

export function toApiParams(filters: AnalyticsFilters): QueryParams {
  return {
    fromYear: filters.fromYear ?? undefined,
    toYear: filters.toYear ?? undefined,
    providerId: filters.providerId ?? undefined,
    countryCode: filters.countryCode ?? undefined,
    rocketConfigId: filters.rocketConfigId ?? undefined,
    orbitId: filters.orbitId ?? undefined,
  };
}

export function buildQueryString(filters: AnalyticsFilters): string {
  const params = new URLSearchParams();
  if (filters.fromYear) params.set("fromYear", String(filters.fromYear));
  if (filters.toYear) params.set("toYear", String(filters.toYear));
  if (filters.providerId) params.set("providerId", String(filters.providerId));
  if (filters.countryCode) params.set("countryCode", filters.countryCode);
  if (filters.rocketConfigId) params.set("rocketConfigId", String(filters.rocketConfigId));
  if (filters.orbitId !== null) params.set("orbitId", String(filters.orbitId));
  return params.toString();
}

export function hasActiveFilters(filters: AnalyticsFilters): boolean {
  return Boolean(
    filters.fromYear ||
      filters.toYear ||
      filters.providerId ||
      filters.countryCode ||
      filters.rocketConfigId ||
      filters.orbitId !== null,
  );
}

export function describeActiveFilters(
  filters: AnalyticsFilters,
  facets: Facets,
  locale: string,
  t: (key: string, values?: Record<string, string | number | Date>) => string,
): string[] {
  const labels: string[] = [];
  if (filters.fromYear) labels.push(t("active.fromYear", { value: filters.fromYear }));
  if (filters.toYear) labels.push(t("active.toYear", { value: filters.toYear }));
  if (filters.providerId) {
    const provider = facets.providers.find((p) => p.id === filters.providerId);
    if (provider) labels.push(t("active.provider", { value: provider.name }));
  }
  if (filters.countryCode) labels.push(t("active.country", { value: formatCountry(filters.countryCode, locale) }));
  if (filters.rocketConfigId) {
    const rocket = facets.rockets.find((r) => r.id === filters.rocketConfigId);
    if (rocket) labels.push(t("active.rocket", { value: rocket.name }));
  }
  if (filters.orbitId === "none") {
    labels.push(t("active.orbitUnknown"));
  } else if (filters.orbitId !== null) {
    const orbit = facets.orbits.find((o) => o.id === filters.orbitId);
    if (orbit) labels.push(t("active.orbit", { value: orbit.name }));
  }
  return labels;
}
