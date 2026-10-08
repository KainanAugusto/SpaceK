import { readScalar, readInteger, readCountry } from "@/lib/format/query";
import type { RawSearchParams } from "@/lib/format/query";
import type { QueryParams } from "@/lib/api/client";
import { formatCountry } from "@/lib/format/country";
import type { Facets, LaunchStatus } from "@/lib/api/types";

export const PAGE_SIZE = 25;

/** BR-01 — `status` e `outcome` são atalhos concorrentes; a API prioriza `status` quando os dois vêm juntos. */
export type Outcome = "decided" | "pending";

export interface LaunchesFilters {
  q: string | null;
  year: number | null;
  providerId: number | null;
  countryCode: string | null;
  rocketConfigId: number | null;
  /** `"none"` é a fatia de órbita desconhecida (BR-11), não um id numérico mágico. */
  orbitId: number | "none" | null;
  status: LaunchStatus | null;
  outcome: Outcome | null;
  page: number;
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

/** `searchParams` é fonte não confiável (usuário edita a URL à mão) — cada campo cai em `null` se malformado, nunca quebra a página. */
export function parseLaunchesFilters(raw: RawSearchParams): LaunchesFilters {
  const status = readScalar(raw, "status");
  const orbitRaw = readScalar(raw, "orbitId");
  const outcome = readScalar(raw, "outcome");
  const page = readInteger(raw, "page");

  return {
    q: readScalar(raw, "q"),
    year: readInteger(raw, "year"),
    providerId: readInteger(raw, "providerId"),
    countryCode: readCountry(raw),
    rocketConfigId: readInteger(raw, "rocketConfigId"),
    orbitId: orbitRaw === "none" ? "none" : (readInteger(raw, "orbitId") ?? null),
    status: status && (STATUS_VALUES as readonly string[]).includes(status) ? (status as LaunchStatus) : null,
    outcome: outcome === "decided" || outcome === "pending" ? outcome : null,
    page: page && page > 0 ? page : 1,
  };
}

/** `q` abaixo do mínimo da API (2 chars) é descartado aqui, não vira `400`. */
export function toApiParams(filters: LaunchesFilters): QueryParams {
  return {
    q: filters.q && filters.q.trim().length >= 2 ? filters.q.trim() : undefined,
    year: filters.year ?? undefined,
    providerId: filters.providerId ?? undefined,
    countryCode: filters.countryCode ?? undefined,
    rocketConfigId: filters.rocketConfigId ?? undefined,
    orbitId: filters.orbitId ?? undefined,
    status: filters.status ?? undefined,
    outcome: filters.status ? undefined : (filters.outcome ?? undefined),
    page: filters.page,
    pageSize: PAGE_SIZE,
  };
}

/**
 * Rótulos legíveis dos filtros ativos, para o estado vazio (docs/06-frontend.md:
 * "diz por que está vazio"). Cruza id → nome contra `facets`, já carregado
 * pela página — nunca um segundo request só para rotular.
 */
export function describeActiveFilters(
  filters: LaunchesFilters,
  facets: Facets,
  t: (key: string, values?: Record<string, string | number | Date>) => string,
  tStatus: (key: string) => string,
  locale: string,
): string[] {
  const labels: string[] = [];

  if (filters.q) labels.push(t("active.search", { value: filters.q }));
  if (filters.year) labels.push(t("active.year", { value: filters.year }));
  if (filters.providerId) {
    const provider = facets.providers.find((p) => p.id === filters.providerId);
    if (provider) labels.push(t("active.provider", { value: provider.name }));
  }
  if (filters.countryCode) {
    labels.push(t("active.country", { value: formatCountry(filters.countryCode, locale) }));
  }
  if (filters.rocketConfigId) {
    const rocket = facets.rockets.find((r) => r.id === filters.rocketConfigId);
    if (rocket) labels.push(t("active.rocket", { value: rocket.name }));
  }
  if (filters.orbitId === "none") {
    labels.push(t("active.orbitUnknown"));
  } else if (filters.orbitId !== null) {
    // `0` é "Elliptical Orbit", um id real (facets) — nunca truthy-check aqui.
    const orbit = facets.orbits.find((o) => o.id === filters.orbitId);
    if (orbit) labels.push(t("active.orbit", { value: orbit.name }));
  }
  if (filters.status) labels.push(t("active.status", { value: tStatus(filters.status) }));
  if (filters.outcome && !filters.status) {
    labels.push(t(filters.outcome === "decided" ? "active.outcomeDecided" : "active.outcomePending"));
  }

  return labels;
}

/** Serializa os filtros de volta pra query string — usado pelos links de paginação (sem JS, sem client component). */
export function buildQueryString(filters: LaunchesFilters, overrides: Partial<LaunchesFilters> = {}): string {
  const merged = { ...filters, ...overrides };
  const params = new URLSearchParams();

  if (merged.q) params.set("q", merged.q);
  if (merged.year) params.set("year", String(merged.year));
  if (merged.providerId) params.set("providerId", String(merged.providerId));
  if (merged.countryCode) params.set("countryCode", merged.countryCode);
  if (merged.rocketConfigId) params.set("rocketConfigId", String(merged.rocketConfigId));
  if (merged.orbitId !== null) params.set("orbitId", String(merged.orbitId));
  if (merged.status) params.set("status", merged.status);
  if (merged.outcome && !merged.status) params.set("outcome", merged.outcome);
  if (merged.page > 1) params.set("page", String(merged.page));

  return params.toString();
}

export function hasActiveFilters(filters: LaunchesFilters): boolean {
  return Boolean(
    filters.q ||
      filters.year ||
      filters.providerId ||
      filters.countryCode ||
      filters.rocketConfigId ||
      // `0` ("Elliptical Orbit") é um id real — truthy check descartaria o filtro.
      filters.orbitId !== null ||
      filters.status ||
      filters.outcome,
  );
}
