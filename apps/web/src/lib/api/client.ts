import type {
  AnalyticsOrbits,
  AnalyticsProviders,
  AnalyticsYears,
  Facets,
  LaunchDetail,
  LaunchList,
  MetaSync,
  NextLaunch,
  Overview,
  PadDetail,
  PadList,
  ProviderDetail,
  ProviderList,
  Timeline,
} from "./types";

/**
 * Cliente de leitura da API. Roda em Server Component — daí a URL absoluta:
 * `fetch` no servidor não resolve caminho relativo, e falar direto com a API
 * evita o salto extra pelo rewrite do `next.config.mjs` (que existe para o
 * browser).
 *
 * Não há cache de cliente por cima disto de propósito: a API já manda `ETag` e
 * `Cache-Control` por rota, e o estado de filtro vive na URL — mudar filtro é
 * navegação, que é render no servidor. Ver ADR 0012.
 */
const API_BASE_URL = process.env.API_BASE_URL ?? "http://localhost:3003";

/**
 * Espelha a política de `Cache-Control` de docs/04-api.md. Mudou lá? Muda
 * aqui no mesmo commit — dois TTLs divergentes para a mesma rota é o tipo de
 * incoerência que ninguém percebe até o dado aparecer velho na tela.
 */
export const REVALIDATE = {
  hot: 60,
  list: 300,
  detail: 300,
  aggregate: 1_800,
  facets: 86_400,
} as const;

export type QueryValue = string | number | boolean | readonly (string | number)[] | undefined;
export type QueryParams = Record<string, QueryValue>;

/** Erro de contrato. Carrega o `code` da RFC 7807 para a UI mapear em i18n — nunca exibe a mensagem crua. */
export class ApiError extends Error {
  constructor(
    readonly status: number,
    readonly code: string,
    message: string,
  ) {
    super(message);
    this.name = "ApiError";
  }
}

/** Array vira CSV — é o formato que os schemas `csv()` da API aceitam. */
function toSearchParams(params: QueryParams | undefined): string {
  if (!params) return "";
  const search = new URLSearchParams();
  for (const [key, value] of Object.entries(params)) {
    if (value === undefined) continue;
    if (Array.isArray(value)) {
      if (value.length === 0) continue;
      search.set(key, value.join(","));
    } else {
      search.set(key, String(value));
    }
  }
  const serialized = search.toString();
  return serialized ? `?${serialized}` : "";
}

async function apiGet<T>(path: string, revalidate: number, params?: QueryParams): Promise<T> {
  const response = await fetch(`${API_BASE_URL}/api${path}${toSearchParams(params)}`, {
    headers: { Accept: "application/json" },
    signal: AbortSignal.timeout(8_000),
    next: { revalidate },
  });

  if (!response.ok) {
    throw await toApiError(response);
  }

  return (await response.json()) as T;
}

async function toApiError(response: Response): Promise<ApiError> {
  // O filtro RFC 7807 da API responde application/problem+json com `code`.
  try {
    const problem: unknown = await response.json();
    if (typeof problem === "object" && problem !== null && "code" in problem) {
      const { code, detail } = problem as { code?: unknown; detail?: unknown };
      return new ApiError(
        response.status,
        typeof code === "string" ? code : "INTERNAL_ERROR",
        typeof detail === "string" ? detail : response.statusText,
      );
    }
  } catch {
    // corpo não-JSON (proxy, timeout) — cai no genérico abaixo
  }
  return new ApiError(response.status, "INTERNAL_ERROR", response.statusText);
}

export const api = {
  overview: () => apiGet<Overview>("/overview", REVALIDATE.hot),

  launches: (params?: QueryParams) => apiGet<LaunchList>("/launches", REVALIDATE.list, params),
  launchBySlug: (slug: string) =>
    apiGet<LaunchDetail>(`/launches/${encodeURIComponent(slug)}`, REVALIDATE.detail),
  nextLaunch: () => apiGet<NextLaunch>("/launches/next", REVALIDATE.hot),
  timeline: (params?: QueryParams) =>
    apiGet<Timeline>("/launches/timeline", REVALIDATE.list, params),

  pads: (params?: QueryParams) => apiGet<PadList>("/pads", REVALIDATE.aggregate, params),
  padBySlug: (slug: string) =>
    apiGet<PadDetail>(`/pads/${encodeURIComponent(slug)}`, REVALIDATE.detail),

  providers: (params?: QueryParams) =>
    apiGet<ProviderList>("/providers", REVALIDATE.aggregate, params),
  providerBySlug: (slug: string) =>
    apiGet<ProviderDetail>(`/providers/${encodeURIComponent(slug)}`, REVALIDATE.aggregate),

  analyticsYears: (params?: QueryParams) =>
    apiGet<AnalyticsYears>("/analytics/years", REVALIDATE.aggregate, params),
  analyticsOrbits: (params?: QueryParams) =>
    apiGet<AnalyticsOrbits>("/analytics/orbits", REVALIDATE.aggregate, params),
  analyticsProviders: (params?: QueryParams) =>
    apiGet<AnalyticsProviders>("/analytics/providers", REVALIDATE.aggregate, params),

  facets: () => apiGet<Facets>("/facets", REVALIDATE.facets),

  /** `no-store`: o painel de frescor não pode ser servido de cache. */
  metaSync: () => apiGet<MetaSync>("/meta/sync", 0),
} as const;
