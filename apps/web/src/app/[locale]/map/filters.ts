import { readScalar, readInteger, readCountry } from "@/lib/format/query";
import type { RawSearchParams } from "@/lib/format/query";
import type { QueryParams } from "@/lib/api/client";
import { formatCountry } from "@/lib/format/country";
import type { Facets, LaunchStatus } from "@/lib/api/types";

/** Mesmo recorte de `GET /pads` (docs/04-api.md) — ano único, não intervalo, diferente de Analytics. */
export interface MapFilters {
  year: number | null;
  providerId: number | null;
  countryCode: string | null;
  status: LaunchStatus | null;
}

const STATUS_VALUES: readonly LaunchStatus[] = [
  "go",
  "tbd",
  "tbc",
  "hold",
  "in_flight",
  "success",
  "failure",
  "partial_failure",
];

export function parseMapFilters(raw: RawSearchParams): MapFilters {
  const status = readScalar(raw, "status");
  return {
    year: readInteger(raw, "year"),
    providerId: readInteger(raw, "providerId"),
    countryCode: readCountry(raw),
    status: status && (STATUS_VALUES as readonly string[]).includes(status) ? (status as LaunchStatus) : null,
  };
}

export function toApiParams(filters: MapFilters): QueryParams {
  return {
    year: filters.year ?? undefined,
    providerId: filters.providerId ?? undefined,
    countryCode: filters.countryCode ?? undefined,
    status: filters.status ?? undefined,
  };
}

export function hasActiveFilters(filters: MapFilters): boolean {
  return Boolean(filters.year || filters.providerId || filters.countryCode || filters.status);
}

export function describeActiveFilters(
  filters: MapFilters,
  facets: Facets,
  locale: string,
  t: (key: string, values?: Record<string, string | number | Date>) => string,
  tStatus: (key: string) => string,
): string[] {
  const labels: string[] = [];
  if (filters.year) labels.push(t("active.year", { value: filters.year }));
  if (filters.providerId) {
    const provider = facets.providers.find((p) => p.id === filters.providerId);
    if (provider) labels.push(t("active.provider", { value: provider.name }));
  }
  if (filters.countryCode) {
    labels.push(t("active.country", { value: formatCountry(filters.countryCode, locale) }));
  }
  if (filters.status) labels.push(t("active.status", { value: tStatus(filters.status) }));
  return labels;
}
