import type { z } from "zod";
import type {
  activityStateSchema,
  countdownModeSchema,
  coverageSchema,
  launchDetailSchema,
  launchImageSchema,
  launchStatusSchema,
  launchSummarySchema,
  netPrecisionSchema,
  orbitRefSchema,
  padRefSchema,
  providerRankingSchema,
  providerRefSchema,
  reliabilityBasisSchema,
  responseMetaSchema,
  rocketDetailRefSchema,
  rocketRefSchema,
} from "./api-schemas";

/**
 * Tipos de resposta compartilhados entre módulos de leitura.
 *
 * TODOS derivados de `api-schemas.ts` por `z.infer` — nunca escritos em
 * paralelo ao schema (docs/09-convencoes.md). Este arquivo é só a superfície
 * de import; a forma canônica vive no schema Zod, que é também o que o Swagger
 * publica e o que o `typegen` do apps/web consome.
 *
 * Mudou a forma? Mexe no schema, e atualiza docs/04-api.md no mesmo commit.
 */

export interface Paginated<T> {
  items: T[];
  page: number;
  pageSize: number;
  total: number;
  totalPages: number;
}

export type Coverage = z.infer<typeof coverageSchema>;
export type ResponseMeta = z.infer<typeof responseMetaSchema>;
export type ApiLaunchStatus = z.infer<typeof launchStatusSchema>;
export type ApiNetPrecision = z.infer<typeof netPrecisionSchema>;
export type ApiCountdownMode = z.infer<typeof countdownModeSchema>;
export type ProviderRef = z.infer<typeof providerRefSchema>;
export type RocketRef = z.infer<typeof rocketRefSchema>;
export type RocketDetailRef = z.infer<typeof rocketDetailRefSchema>;
export type OrbitRef = z.infer<typeof orbitRefSchema>;
export type PadRef = z.infer<typeof padRefSchema>;
export type LaunchImage = z.infer<typeof launchImageSchema>;
export type LaunchSummary = z.infer<typeof launchSummarySchema>;
export type LaunchDetail = z.infer<typeof launchDetailSchema>;
export type ActivityState = z.infer<typeof activityStateSchema>;
export type ReliabilityBasis = z.infer<typeof reliabilityBasisSchema>;
export type ProviderRanking = z.infer<typeof providerRankingSchema>;
