# 04 — Contrato de API

Base `/api` · REST · JSON · Swagger em `/api/docs`.

O NestJS publica o schema; `apps/web` roda `pnpm --filter @spacek/web typegen`
(`openapi-typescript`) e o arquivo gerado é **commitado e nunca editado à mão**.

**A forma canônica de toda resposta é um schema Zod** — `common/api-schemas.ts` para os tipos
compartilhados, `<módulo>/<módulo>.dto.ts` para os envelopes. Os tipos TypeScript da API saem por
`z.infer`, e o `@ZodResponse` no controller publica o schema **e faz o compilador provar que o
retorno do método casa com ele**. Os tipos abaixo são a forma legível do contrato; a fonte executável
está nos schemas ([ADR 0011](adr/0011-contrato-publicado-por-zod.md)).

> Os **query params** das tabelas abaixo ainda **não** são publicados no OpenAPI — só as respostas.
> O motivo e a condição de revisão estão no ADR 0011.

Sem `/v1/`: consumidor único, monorepo, contrato tipado. Versionar seria cerimônia sem ganho.

## Princípios

1. **Lista devolve resumo, nunca a entidade.** `LaunchSummary`, não `Launch`.
2. **A API entrega número pronto. O frontend nunca recalcula métrica.**
3. **`null` é `null`.** `reliability: null` nunca vira `0` ([`BR-11`](03-regras-de-negocio.md)).
4. **Sem texto localizado.** Enums, códigos ISO e ISO 8601 UTC. `next-intl` e `Intl` traduzem e
   formatam no `apps/web`.
5. **Todo `GET` é cacheável**, e o ETag é exato porque o banco é imutável entre syncs.
6. **Todo endpoint agregado carrega `meta`** ([`BR-13`](03-regras-de-negocio.md)).

## Tipos compartilhados

```ts
type Paginated<T> = {
  items: T[]; page: number; pageSize: number; total: number; totalPages: number;
};

type Coverage = {
  launchCount: number;
  expectedCount: number | null;     // count da LL2 na última sonda de reconciliação
  fromNet: string | null;
  toNet: string | null;
  isComplete: boolean;              // backfill concluído E drift dentro da tolerância
};

type ResponseMeta = {
  generatedAt: string;
  lastSyncedAt: string | null;
  staleness: 'fresh' | 'stale' | 'critical';
  contractHealth: 'ok' | 'degraded';
  dataSource: 'live' | 'dev_mirror' | 'fixtures';
  windowLabel: string;
  coverage: Coverage;
  dataHealth: { orphanCount: number; missingPadCoords: number; missingOrbit: number };
};

type LaunchStatus = 'go'|'tbd'|'tbc'|'hold'|'in_flight'|'success'|'failure'|'partial_failure';

type NetPrecision = 'second'|'minute'|'hour'|'day'|'month'
                  | 'quarter_1'|'quarter_2'|'quarter_3'|'quarter_4'
                  | 'half_1'|'half_2'|'year'|'unknown';

/// BR-08 — calculado no servidor. O frontend NUNCA deriva isto de netPrecision.
type CountdownMode = 'exact' | 'hour' | 'day' | 'window';

type ProviderRef = { id: number; slug: string; name: string; abbrev: string | null;
                     type: string | null; countryCodes: string[] };

type RocketRef   = { id: number; slug: string; name: string; fullName: string;
                     families: string[] };

/** Só em `LaunchDetail` — lista/timeline/facets/providers ficam no `RocketRef` compacto acima. */
type RocketDetailRef = RocketRef & { reusable: boolean | null; maidenFlight: string | null };

type OrbitRef    = { id: number; name: string; abbrev: string | null;
                     celestialBody: string | null };

type PadRef      = { id: number; slug: string; name: string;
                     latitude: number | null; longitude: number | null;
                     location: { id: number; name: string; countryCode: string | null;
                                 timezone: string | null } | null };

type LaunchImage = { url: string; thumbnailUrl: string | null; credit: string | null;
                     licenseName: string | null; licenseUrl: string | null;
                     singleUse: boolean };

type LaunchSummary = {
  slug: string;
  name: string;
  net: string;                      // ISO 8601 UTC
  netPrecision: NetPrecision;
  countdownMode: CountdownMode;     // BR-08
  windowStart: string | null;
  windowEnd: string | null;
  status: LaunchStatus;
  isAwaitingResult: boolean;        // BR-01 — net passou, status ainda não resolvido
  provider: ProviderRef | null;
  rocket: RocketRef | null;
  missionName: string | null;
  orbit: OrbitRef | null;
  pad: PadRef | null;
  image: LaunchImage | null;
};

type LaunchDetail = Omit<LaunchSummary, 'rocket'> & {
  rocket: RocketDetailRef | null;      // `reusable`/`voo inaugural` — Mission Detail (docs/06)
  launchDesignator: string | null;
  missionType: string | null;
  missionDescription: string | null;   // sempre EN — não traduzir
  failReason: string | null;           // só em status de falha
  programNames: string[];
  agencyAttemptCount: number | null;   // BR-10 — número da LL2, exibir rotulado
  llLastUpdated: string;
  sourceUrl: string;                   // link de volta para a LL2 — BR-14
};
```

> **`countdownMode` e `isAwaitingResult` são calculados no servidor de propósito.** Se o web
> derivasse o modo a partir de `netPrecision`, um lançamento de precisão anual acabaria tickando
> segundos num componente e mostrando intervalo em outro. Uma implementação só.

## Launches

### `GET /launches`

| Param | Tipo | Default | Nota |
|---|---|---|---|
| `q` | string, min 2 | — | `word_similarity` sobre `name`, que já embute foguete e missão. **Não** `similarity` — ver `02` |
| `year` | int 1957–ano+5 | — | Ano UTC de `net`. Mutuamente exclusivo com `from`/`to` |
| `from` / `to` | ISO date | — | Intervalo de `net` |
| `providerId` | int csv | — | OR |
| `countryCode` | alpha-2 csv | — | **País do sítio** (`location.countryCode`) — `BR-07` |
| `rocketConfigId` | int csv | — | OR |
| `orbitId` | int csv \| `none` | — | `none` seleciona a fatia de órbita desconhecida |
| `padId` | int csv | — | OR |
| `status` | enum csv | — | OR |
| `outcome` | `decided` \| `pending` | — | Atalho sobre `status` — `BR-01` |
| `sort` | `-net` \| `net` \| `name` \| `relevance` | `-net` | `relevance` só com `q`; sem `q` cai para `-net` |
| `page` | int | 1 | |
| `pageSize` | int | 25 | máx 100 |

→ `200` `Paginated<LaunchSummary> & { meta: ResponseMeta }` · `400` `VALIDATION_FAILED`

`orbitId=none` em vez de um `-1` mágico, para que a fatia `Unknown` do gráfico seja clicável e
endereçável.

### `GET /launches/next`

→ `200` `{ next: LaunchDetail | null; heroStep: 0|1|2|3|4|null; isFallbackToPast: boolean;
reason: 'no_upcoming_launch' | null; meta: ResponseMeta }`

**Nunca `404`.** Não haver lançamento futuro é estado legítimo do produto (e sintoma que vale
expor), não erro. `heroStep` é o degrau da cadeia de [`BR-09`](03-regras-de-negocio.md) que
respondeu — a UI usa para escolher o rótulo.

### `GET /launches/timeline`

`?lookbackDays` (default 3, máx 14) · `?lookaheadDays` (default 7, máx 30)

→ `200` `{ items: LaunchSummary[]; window: { from: string; to: string }; meta: ResponseMeta }`

Janela **rolante**, nunca `date_trunc('week')`: semana-calendário está vazia às 00:05 de segunda
e só mostra passado no domingo à noite. O lado futuro inclui apenas tier ≤ `day` (`BR-08`).

### `GET /launches/:slug`

→ `200` `LaunchDetail & { meta: ResponseMeta }` · `404` `LAUNCH_NOT_FOUND`

Sem busca sob demanda na LL2. Não há nada para hidratar — o backfill guardou o grafo inteiro.

## Providers

```ts
type ProviderRanking = {
  provider: ProviderRef;
  decidedTotal: number;
  successCount: number;
  failureCount: number;
  partialFailureCount: number;
  pendingCount: number;             // BR-01 — nunca somado a decidedTotal
  successCredit: number;            // `s` de BR-02
  successRateRaw: number | null;    // BR-04 — evidência, nunca ordena
  reliability: number | null;       // BR-03 — null abaixo do piso
  reliabilityBasis: 'smoothed' | 'insufficient_data';
  launchesTrailing365: number;
  launchesPrevious365: number;      // BR-05 — a UI exibe "45 vs 38"
  momentum: number | null;          // BR-05
  cadence: number | null;           // BR-06
  activityState: 'active' | 'dormant' | 'historical';
  peakYear: number | null;          // BR-06 — para `historical`
  peakYearCount: number | null;
  firstLaunch: string | null;
  lastLaunch: string | null;
  llConsecutiveSuccesses: number | null;   // BR-10 — número da LL2, rotulado
};
```

`reliabilityBasis` é o campo de honestidade: um `reliability: null` com base declarada é um fato;
um `0` seria mentira.

### `GET /providers`

`?sort=activity|reliability|total|cadence|momentum` (default `activity`) · `?countryCode=` ·
`?type=` · `?activityState=` · `?minDecided=` (default 1) · `?window=10y|all` (default `10y`) ·
`?page=` · `?pageSize=` (default 25, máx 100)

→ `200` `Paginated<ProviderRanking> & { globalSuccessRate: number; meta: ResponseMeta }`

`globalSuccessRate` é o prior `C` de `BR-03`. Devolvido para a UI poder mostrar **para onde** todo
mundo está sendo encolhido — é o que transforma o número de mágico em explicável.

`window=all` serve a ficha histórica, e a resposta vem com `windowLabel` correspondente. **Não
existe ordenação por `reliability` com `window=all`** — é o leaderboard all-time proibido por
`BR-07`; o servidor responde `400` `CONFLICTING_FILTERS`.

### `GET /providers/:slug`

→ `200`
```ts
{
  provider: ProviderRef & { foundingYear: number | null; parentName: string | null;
                            logoUrl: string | null; wikiUrl: string | null;
                            description: string | null };
  stats: ProviderRanking;
  audit: { reliabilityC: number; reliabilityM: number;
           windowStart: string; computedAt: string };      // BR-03 — a aritmética à vista
  rockets: (RocketRef & { launchCount: number })[];
  orbits: (OrbitRef & { launchCount: number })[];
  launchesPerYear: { year: number; total: number; successCount: number;
                     failureCount: number; partialFailureCount: number }[];
  recentLaunches: LaunchSummary[];
  upcomingLaunches: LaunchSummary[];
  meta: ResponseMeta;
}
```
· `404` `PROVIDER_NOT_FOUND`

O bloco `audit` existe porque `C` muda a cada run: sem ele um score na tela não pode ser
explicado.

## Pads — o mapa

### `GET /pads`

`?year=` · `?providerId=` · `?status=` · `?countryCode=` (país do sítio) · `?minLaunches=`
(default 1)

→ `200`
```ts
{
  items: Array<{ pad: PadRef; launchCount: number;
                 lastLaunch: string | null; nextLaunch: string | null;
                 topProvider: ProviderRef | null }>;
  omittedWithoutCoordinates: number;
  meta: ResponseMeta;
}
```

Chamado `/pads` e não `/map/points`: é um recurso, e a convenção é uma pasta por recurso.

`omittedWithoutCoordinates` existe porque plataformas marítimas e alguns sítios históricos têm
lat/long nula — mapa que descarta ponto em silêncio é mapa que mente sobre volume (`BR-11`).

### `GET /pads/:slug`

→ `200` `{ pad: PadRef; launchCount: number; launchesPerYear: […];
recentLaunches: LaunchSummary[]; meta: ResponseMeta }` · `404` `PAD_NOT_FOUND`

## Analytics

Todos os filtros são opcionais e compõem entre si.

### `GET /analytics/years`

`?fromYear=` · `?toYear=` · `?providerId=` · `?countryCode=` · `?rocketConfigId=` · `?orbitId=`

→ `200`
```ts
{
  years: Array<{ year: number; total: number;
                 successCount: number; failureCount: number;
                 partialFailureCount: number; pendingCount: number;
                 successRate: number | null;      // BR-02 — por contagem, pending excluído
                 isPartialYear: boolean;          // BR-12
                 projectedTotal: number | null;   // BR-12 — null se elapsed < 0.25
                 providerCount: number }>;
  scope: { launchCount: number; filters: Record<string, unknown> };
  meta: ResponseMeta;
}
```

### `GET /analytics/orbits`

Mesmos filtros → `200`
```ts
{ orbits: Array<{ orbit: OrbitRef; launchCount: number; sharePct: number }>;
  knownCount: number; unknownCount: number; total: number;
  scope: { launchCount: number; filters: Record<string, unknown> };
  meta: ResponseMeta }
```

`unknownCount` vem **separado**, nunca como uma órbita chamada "Unknown" dentro do array e nunca
descartado: descartar encolhe o denominador e infla todas as fatias (`BR-11`).

`sharePct` é calculado **no banco** para que o frontend não recalcule métrica.

### `GET /analytics/providers`

Mesmos filtros · `?limit=` (default 15, máx 50)

→ `200` `{ providers: ProviderRanking[]; globalSuccessRate: number;
scope: { launchCount: number; filters: Record<string, unknown> }; meta: ResponseMeta }`

`scope.launchCount` é o denominador filtrado, e **a UI é obrigada a exibir** (`BR-13`).

## Composições

### `GET /overview`

A home tem seis blocos; seis round-trips deixariam o LCP preso no mais lento. Um controller
compõe seis chamadas de service, um header de cache, um `meta`.

→ `200`
```ts
{
  nextLaunch: LaunchDetail | null;
  heroStep: 0|1|2|3|4|null;
  isFallbackToPast: boolean;
  trailing12Months: { total: number; successCount: number; failureCount: number;
                      partialFailureCount: number; successRate: number | null };
  years: Array<{ year: number; total: number; successCount: number;
                 failureCount: number; partialFailureCount: number;
                 isPartialYear: boolean }>;            // últimos 20
  topProviders: ProviderRanking[];                     // 10, por atividade
  thisWeek: LaunchSummary[];
  mapSummary: { padCount: number; countryCount: number };
  meta: ResponseMeta;
}
```

> **`trailing12Months`, não "ano corrente".** Em janeiro, "ano corrente" teria ~15 lançamentos e
> provavelmente zero falhas — o bloco anunciaria 100% de sucesso na primeira tela. `BR-12`.

Este endpoint existe **porque a home tem seis blocos**, não como padrão geral. Toda página
dedicada usa os endpoints de recurso.

### `GET /facets`

→ `200` `{ providers: ProviderRef[]; rockets: RocketRef[]; orbits: OrbitRef[];
countries: { code: string; padCount: number }[]; statuses: LaunchStatus[];
yearRange: { from: number; to: number } }`

Um endpoint e não cinco: a barra de filtros precisa de todos ao mesmo tempo, somam poucas centenas
de linhas, e só mudam quando aparece operador novo. Cache de 24 h.

## `GET /health`

Endpoint de readiness: consulta `SELECT 1`, retorna `{ "status": "ok" }` ou `503`
`DATABASE_UNAVAILABLE`. `Cache-Control: no-store`; não informa credenciais ou detalhes do banco.

## `GET /meta/sync`

```ts
{
  lanes: Array<{ lane: 'backfill'|'upcoming_near'|'delta'|'reconcile'|'dimensions'|'derived';
                 status: 'running'|'success'|'partial'|'failed';
                 startedAt: string; finishedAt: string | null;
                 requestCount: number; pagesFetched: number;
                 rowsUpserted: number; rowsFailed: number; error: string | null }>;
  budget: { hourlyLimit: number; hourlyReserve: number;
            usedLastHour: number; remaining: number;
            nextSlotAt: string | null; breakerOpenUntil: string | null };
  backfill: { windowIndex: number | null; totalWindows: number;
              nextOffset: number | null; completedAt: string | null };
  integrity: { remoteCount: number | null; localCount: number;
               drift: number | null; probedAt: string | null };
  freshness: { lastSuccessfulUpsertAt: string | null;
               staleness: 'fresh'|'stale'|'critical';
               contractHealth: 'ok'|'degraded';
               dataSource: 'live'|'dev_mirror'|'fixtures' };
  coverage: Coverage;
  dataHealth: { orphanCount: number; missingPadCoords: number; missingOrbit: number };
}
```

`Cache-Control: no-store`.

`budget` é a melhor parte deste endpoint: quem avalia o projeto vê o teto de 15 requests/hora
sendo respeitado **em tempo real**. É a restrição mais difícil do projeto e, sem isso, a mais
invisível.

## Erros — RFC 7807

`Content-Type: application/problem+json`. `requestId` também vai no header `x-request-id`.

```json
{
  "type": "https://spacek.dev/problems/launch-not-found",
  "status": 404,
  "code": "LAUNCH_NOT_FOUND",
  "title": "Launch not found",
  "detail": "No launch matches the slug \"falcon-9-starlink-99-99\".",
  "instance": "/api/launches/falcon-9-starlink-99-99",
  "requestId": "4f2c1a9e"
}
```

| `code` | Status | Quando |
|---|---|---|
| `VALIDATION_FAILED` | 400 | Rejeição do Zod; `errors[]` traz campo e motivo |
| `YEAR_OUT_OF_RANGE` | 400 | `year` fora de 1957 … ano+5 |
| `CONFLICTING_FILTERS` | 400 | `year` junto de `from`/`to`; ou `sort=reliability` com `window=all` (`BR-07`) |
| `ROUTE_NOT_FOUND` | 404 | Rota inexistente. **Não** é 404 de recurso — mapear para `LAUNCH_NOT_FOUND` mentiria sobre o que o cliente pediu |
| `LAUNCH_NOT_FOUND` | 404 | Slug desconhecido |
| `PROVIDER_NOT_FOUND` | 404 | Slug desconhecido |
| `PAD_NOT_FOUND` | 404 | Slug desconhecido |
| `DATABASE_UNAVAILABLE` | 503 | Postgres inalcançável |
| `INTERNAL_ERROR` | 500 | Não classificado |

> **Não existe `SPACEDEVS_UNAVAILABLE`, por construção.** O caminho de leitura não alcança a LL2
> ([`01-arquitetura.md`](01-arquitetura.md)), então indisponibilidade da fonte é *estruturalmente
> incapaz* de gerar 5xx. A ausência desse erro no contrato é a expressão em API de toda a política
> de degradação.

## Cache

O banco é **imutável entre syncs**. Isso torna o ETag exatamente correto, não uma aproximação:

```
ETag: W/"<lastSuccessfulUpsertEpoch>-<routeKey>-<queryHash>"
```

`If-None-Match` → `304` sem corpo e **sem executar query**.

| Rota | `Cache-Control` |
|---|---|
| `/overview`, `/launches/next` | `public, max-age=60, stale-while-revalidate=300` |
| `/launches`, `/launches/timeline` | `public, max-age=300, stale-while-revalidate=1800` |
| `/launches/:slug`, `/pads/:slug` | `public, max-age=300, stale-while-revalidate=3600` |
| `/providers`, `/providers/:slug`, `/pads`, `/analytics/*` | `public, max-age=1800, stale-while-revalidate=86400` |
| `/facets` | `public, max-age=86400` |
| `/meta/sync` | `no-store` |

As rotas quentes ganham 60 s não porque o dado muda mais rápido, mas porque o herói é o único
lugar onde um `net` velho é visível. Analytics tolera 30 min porque dado histórico muda uma vez
por dia.

`Vary: Accept-Encoding` apenas — sem auth, sem locale na API.
