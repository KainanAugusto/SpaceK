import type { components } from "./schema";

/**
 * Apelidos amigáveis para os tipos GERADOS do Swagger.
 *
 * Nada aqui é escrito à mão — cada alias aponta para `components["schemas"]`
 * de `schema.d.ts`, que sai do `pnpm typegen`. Se um campo mudar na API, o
 * erro aparece aqui, não em runtime (docs/09-convencoes.md).
 */
type Schemas = components["schemas"];

export type Overview = Schemas["OverviewResponseDto"];
export type LaunchList = Schemas["ListLaunchesResponseDto"];
export type LaunchDetail = Schemas["LaunchDetailResponseDto"];
export type NextLaunch = Schemas["NextLaunchResponseDto"];
export type Timeline = Schemas["TimelineResponseDto"];
export type PadList = Schemas["PadListResponseDto"];
export type PadDetail = Schemas["PadDetailResponseDto"];
export type ProviderList = Schemas["ProviderListResponseDto"];
export type ProviderDetail = Schemas["ProviderDetailResponseDto"];
export type AnalyticsYears = Schemas["AnalyticsYearsResponseDto"];
export type AnalyticsOrbits = Schemas["AnalyticsOrbitsResponseDto"];
export type AnalyticsProviders = Schemas["AnalyticsProvidersResponseDto"];
export type Facets = Schemas["FacetsResponseDto"];
export type MetaSync = Schemas["MetaSyncResponseDto"];

/** Derivados de dentro dos envelopes — uma definição, nunca reescrita. */
export type ResponseMeta = Overview["meta"];
export type Coverage = ResponseMeta["coverage"];
export type Staleness = ResponseMeta["staleness"];
export type DataSource = ResponseMeta["dataSource"];
export type LaunchSummary = Timeline["items"][number];
export type ProviderRanking = ProviderList["items"][number];
export type ProviderRef = LaunchSummary["provider"];
export type LaunchImage = LaunchSummary["image"];
export type LaunchStatus = LaunchSummary["status"];
export type NetPrecision = LaunchSummary["netPrecision"];

/** BR-08 — vem do servidor. O frontend NUNCA deriva isto de `netPrecision`. */
export type CountdownMode = LaunchSummary["countdownMode"];

export type HeroStep = NextLaunch["heroStep"];
export type YearBreakdown = AnalyticsYears["years"][number];
export type OrbitShare = AnalyticsOrbits["orbits"][number];

/** O herói pode ser um `UPCOMING` ou o último `CONCLUDED` (degrau 4, `BR-09`) — mesmo shape. */
export type HeroLaunch = NonNullable<Overview["nextLaunch"]>;
export type OverviewYear = Overview["years"][number];
export type OverviewProvider = Overview["topProviders"][number];
export type ThisWeekLaunch = Overview["thisWeek"][number];

/** Só a Mission Detail — `reusable`/`maidenFlight`, ausentes no `RocketRef` compacto de lista. */
export type RocketDetailRef = NonNullable<LaunchDetail["rocket"]>;

export type LaunchListItem = LaunchList["items"][number];
export type FacetProvider = Facets["providers"][number];
export type FacetRocket = Facets["rockets"][number];
export type FacetOrbit = Facets["orbits"][number];
export type FacetCountry = Facets["countries"][number];

export type AnalyticsProviderItem = AnalyticsProviders["providers"][number];

export type PadSummary = PadList["items"][number];

export type ProviderProfile = ProviderDetail["provider"];
export type ProviderAudit = ProviderDetail["audit"];
export type ProviderRocketUsage = ProviderDetail["rockets"][number];
export type ProviderOrbitUsage = ProviderDetail["orbits"][number];
export type ProviderYearBreakdown = ProviderDetail["launchesPerYear"][number];
