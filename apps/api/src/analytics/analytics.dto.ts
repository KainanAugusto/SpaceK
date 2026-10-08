import { createZodDto } from "nestjs-zod";
import { z } from "zod";
import {
  orbitRefSchema,
  providerRankingSchema,
  responseMetaSchema,
} from "../common/api-schemas";

/** BR-13 — o denominador filtrado, que a UI é OBRIGADA a exibir. */
const scopeSchema = z.object({
  launchCount: z.number().int(),
  filters: z.record(z.string(), z.unknown()),
});

export const analyticsYearsResponseSchema = z.object({
  years: z.array(
    z.object({
      year: z.number().int(),
      total: z.number().int(),
      successCount: z.number().int(),
      failureCount: z.number().int(),
      partialFailureCount: z.number().int(),
      pendingCount: z.number().int(),
      successRate: z.number().nullable(),
      /** BR-12 — ano corrente nunca comparado como cheio. */
      isPartialYear: z.boolean(),
      projectedTotal: z.number().int().nullable(),
      providerCount: z.number().int(),
    }),
  ),
  scope: scopeSchema,
  meta: responseMetaSchema,
});
export class AnalyticsYearsResponseDto extends createZodDto(analyticsYearsResponseSchema) {}

export const analyticsOrbitsResponseSchema = z.object({
  orbits: z.array(
    z.object({
      orbit: orbitRefSchema,
      launchCount: z.number().int(),
      sharePct: z.number(),
    }),
  ),
  knownCount: z.number().int(),
  /** BR-11 — separado e NUNCA descartado: descartar infla todas as fatias. */
  unknownCount: z.number().int(),
  total: z.number().int(),
  scope: scopeSchema,
  meta: responseMetaSchema,
});
export class AnalyticsOrbitsResponseDto extends createZodDto(analyticsOrbitsResponseSchema) {}

export const analyticsProvidersResponseSchema = z.object({
  providers: z.array(providerRankingSchema),
  globalSuccessRate: z.number(),
  scope: scopeSchema,
  meta: responseMetaSchema,
});
export class AnalyticsProvidersResponseDto extends createZodDto(analyticsProvidersResponseSchema) {}
