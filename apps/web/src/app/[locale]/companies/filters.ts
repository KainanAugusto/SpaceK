import { readScalar, readInteger, readCountry } from "@/lib/format/query";
import type { RawSearchParams } from "@/lib/format/query";
import type { QueryParams } from "@/lib/api/client";

export const PAGE_SIZE = 25;

export type CompanySort = "activity" | "reliability" | "total" | "cadence" | "momentum";

const SORT_VALUES: readonly CompanySort[] = ["activity", "reliability", "total", "cadence", "momentum"];

export interface CompaniesFilters {
  sort: CompanySort;
  countryCode: string | null;
  page: number;
}

/** `searchParams` é fonte não confiável — malformado cai no default, nunca quebra a página. */
export function parseCompaniesFilters(raw: RawSearchParams): CompaniesFilters {
  const sort = readScalar(raw, "sort");
  const page = readInteger(raw, "page") ?? 1;

  return {
    sort: sort && (SORT_VALUES as readonly string[]).includes(sort) ? (sort as CompanySort) : "activity",
    countryCode: readCountry(raw),
    page: Number.isFinite(page) && page > 0 ? page : 1,
  };
}

/** Ranking sempre na janela de 10 anos (BR-07) — não existe `window=all` aqui, isso é proibido. */
export function toApiParams(filters: CompaniesFilters): QueryParams {
  return {
    sort: filters.sort,
    countryCode: filters.countryCode ?? undefined,
    window: "10y",
    minDecided: 1,
    page: filters.page,
    pageSize: PAGE_SIZE,
  };
}

export function buildQueryString(filters: CompaniesFilters, overrides: Partial<CompaniesFilters> = {}): string {
  const merged = { ...filters, ...overrides };
  const params = new URLSearchParams();

  if (merged.sort !== "activity") params.set("sort", merged.sort);
  if (merged.countryCode) params.set("countryCode", merged.countryCode);
  if (merged.page > 1) params.set("page", String(merged.page));

  return params.toString();
}

export function hasActiveFilters(filters: CompaniesFilters): boolean {
  return filters.sort !== "activity" || Boolean(filters.countryCode);
}

export function describeActiveFilters(
  filters: CompaniesFilters,
  locale: string,
  t: (key: string, values?: Record<string, string | number | Date>) => string,
  formatCountry: (code: string, locale: string) => string,
): string[] {
  const labels: string[] = [];
  if (filters.sort !== "activity") labels.push(t(`filters.sort.${filters.sort}`));
  if (filters.countryCode) labels.push(formatCountry(filters.countryCode, locale));
  return labels;
}
