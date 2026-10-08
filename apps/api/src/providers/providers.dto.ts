import { createZodDto } from "nestjs-zod";
import { z } from "zod";
import {
  launchSummarySchema,
  orbitRefSchema,
  paginatedSchema,
  providerRankingSchema,
  providerRefSchema,
  responseMetaSchema,
  rocketRefSchema,
} from "../common/api-schemas";

export const providerListResponseSchema = paginatedSchema(providerRankingSchema).extend({
  /** O prior `C` de BR-03, para a UI mostrar PARA ONDE todo mundo é encolhido. */
  globalSuccessRate: z.number(),
  meta: responseMetaSchema,
});
export class ProviderListResponseDto extends createZodDto(providerListResponseSchema) {}

export const providerDetailResponseSchema = z.object({
  provider: providerRefSchema.extend({
    foundingYear: z.number().int().nullable(),
    parentName: z.string().nullable(),
    logoUrl: z.string().nullable(),
    wikiUrl: z.string().nullable(),
    description: z.string().nullable(),
  }),
  stats: providerRankingSchema,
  /** BR-03 — a aritmética à vista. Sem isto um score na tela não se explica. */
  audit: z.object({
    reliabilityC: z.number(),
    reliabilityM: z.number().int(),
    windowStart: z.string(),
    computedAt: z.string(),
  }),
  rockets: z.array(rocketRefSchema.extend({ launchCount: z.number().int() })),
  orbits: z.array(orbitRefSchema.extend({ launchCount: z.number().int() })),
  launchesPerYear: z.array(
    z.object({
      year: z.number().int(),
      total: z.number().int(),
      successCount: z.number().int(),
      failureCount: z.number().int(),
      partialFailureCount: z.number().int(),
    }),
  ),
  recentLaunches: z.array(launchSummarySchema),
  upcomingLaunches: z.array(launchSummarySchema),
  meta: responseMetaSchema,
});
export class ProviderDetailResponseDto extends createZodDto(providerDetailResponseSchema) {}
