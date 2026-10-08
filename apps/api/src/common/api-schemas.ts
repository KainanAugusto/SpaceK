import { z } from "zod";

/**
 * Schemas de RESPOSTA. Espelha docs/04-api.md, "Tipos compartilhados".
 *
 * Por que Zod e não interface escrita à mão: a convenção do projeto é "tipos
 * derivados por `z.infer`, nunca escritos em paralelo ao schema"
 * (docs/09-convencoes.md). Aqui isso rende três coisas de uma vez — o tipo
 * TypeScript, o schema publicado no Swagger (via `createZodDto`), e daí o tipo
 * gerado no `apps/web` pelo `typegen`. Uma definição, três consumidores.
 *
 * `api-types.ts` re-exporta os tipos inferidos daqui e continua sendo a
 * superfície de import dos módulos.
 */

export const coverageSchema = z.object({
  launchCount: z.number().int(),
  expectedCount: z.number().int().nullable(),
  fromNet: z.string().nullable(),
  toNet: z.string().nullable(),
  isComplete: z.boolean(),
});

export const dataHealthSchema = z.object({
  orphanCount: z.number().int(),
  missingPadCoords: z.number().int(),
  missingOrbit: z.number().int(),
});

export const responseMetaSchema = z.object({
  generatedAt: z.string(),
  lastSyncedAt: z.string().nullable(),
  staleness: z.enum(["fresh", "stale", "critical"]),
  contractHealth: z.enum(["ok", "degraded"]),
  dataSource: z.enum(["live", "dev_mirror", "fixtures"]),
  windowLabel: z.string(),
  coverage: coverageSchema,
  dataHealth: dataHealthSchema,
});

export const launchStatusSchema = z.enum([
  "go",
  "tbd",
  "tbc",
  "hold",
  "in_flight",
  "success",
  "failure",
  "partial_failure",
]);

export const netPrecisionSchema = z.enum([
  "second",
  "minute",
  "hour",
  "day",
  "month",
  "quarter_1",
  "quarter_2",
  "quarter_3",
  "quarter_4",
  "half_1",
  "half_2",
  "year",
  "unknown",
]);

/** BR-08 — calculado no servidor. O frontend NUNCA deriva isto de netPrecision. */
export const countdownModeSchema = z.enum(["exact", "hour", "day", "window"]);

export const providerRefSchema = z.object({
  id: z.number().int(),
  slug: z.string(),
  name: z.string(),
  abbrev: z.string().nullable(),
  type: z.string().nullable(),
  countryCodes: z.array(z.string()),
});

export const rocketRefSchema = z.object({
  id: z.number().int(),
  slug: z.string(),
  name: z.string(),
  fullName: z.string(),
  families: z.array(z.string()),
});

/**
 * Só a Mission Detail (`launchDetailSchema`) usa isto — lista/timeline/facets/providers ficam no
 * `rocketRefSchema` compacto. `reusable`/`maidenFlight` já vêm de `rocket_configs` (lane
 * `dimensions`), só não estavam expostos: docs/06-frontend.md pede "foguete (família, reusável,
 * voo inaugural)" na página da missão.
 */
export const rocketDetailRefSchema = rocketRefSchema.extend({
  reusable: z.boolean().nullable(),
  maidenFlight: z.string().nullable(),
});

export const orbitRefSchema = z.object({
  id: z.number().int(),
  name: z.string(),
  abbrev: z.string().nullable(),
  celestialBody: z.string().nullable(),
});

export const padRefSchema = z.object({
  id: z.number().int(),
  slug: z.string(),
  name: z.string(),
  latitude: z.number().nullable(),
  longitude: z.number().nullable(),
  location: z
    .object({
      id: z.number().int(),
      name: z.string(),
      countryCode: z.string().nullable(),
      timezone: z.string().nullable(),
    })
    .nullable(),
});

export const launchImageSchema = z.object({
  url: z.string(),
  thumbnailUrl: z.string().nullable(),
  credit: z.string().nullable(),
  licenseName: z.string().nullable(),
  licenseUrl: z.string().nullable(),
  singleUse: z.boolean(),
});

export const launchSummarySchema = z.object({
  slug: z.string(),
  name: z.string(),
  net: z.string(),
  netPrecision: netPrecisionSchema,
  countdownMode: countdownModeSchema,
  windowStart: z.string().nullable(),
  windowEnd: z.string().nullable(),
  status: launchStatusSchema,
  isAwaitingResult: z.boolean(),
  provider: providerRefSchema.nullable(),
  rocket: rocketRefSchema.nullable(),
  missionName: z.string().nullable(),
  orbit: orbitRefSchema.nullable(),
  pad: padRefSchema.nullable(),
  image: launchImageSchema.nullable(),
});

export const launchDetailSchema = launchSummarySchema.extend({
  rocket: rocketDetailRefSchema.nullable(),
  launchDesignator: z.string().nullable(),
  missionType: z.string().nullable(),
  missionDescription: z.string().nullable(),
  failReason: z.string().nullable(),
  programNames: z.array(z.string()),
  agencyAttemptCount: z.number().int().nullable(),
  llLastUpdated: z.string(),
  sourceUrl: z.string(),
});

export const activityStateSchema = z.enum(["active", "dormant", "historical"]);
export const reliabilityBasisSchema = z.enum(["smoothed", "insufficient_data"]);

/** BR-03 a BR-07 — leitura de `provider_stats`. Nunca recalculado no frontend. */
export const providerRankingSchema = z.object({
  provider: providerRefSchema,
  decidedTotal: z.number().int(),
  successCount: z.number().int(),
  failureCount: z.number().int(),
  partialFailureCount: z.number().int(),
  pendingCount: z.number().int(),
  successCredit: z.number(),
  successRateRaw: z.number().nullable(),
  reliability: z.number().nullable(),
  reliabilityBasis: reliabilityBasisSchema,
  launchesTrailing365: z.number().int(),
  launchesPrevious365: z.number().int(),
  momentum: z.number().nullable(),
  cadence: z.number().nullable(),
  activityState: activityStateSchema,
  peakYear: z.number().int().nullable(),
  peakYearCount: z.number().int().nullable(),
  firstLaunch: z.string().nullable(),
  lastLaunch: z.string().nullable(),
  llConsecutiveSuccesses: z.number().int().nullable(),
});

/**
 * `Paginated<T>` é genérico em TypeScript, mas o OpenAPI precisa de schema
 * concreto — daí o helper produzir um schema por tipo de item em vez de um
 * `$ref` genérico.
 */
export function paginatedSchema<T extends z.ZodTypeAny>(item: T) {
  return z.object({
    items: z.array(item),
    page: z.number().int(),
    pageSize: z.number().int(),
    total: z.number().int(),
    totalPages: z.number().int(),
  });
}
