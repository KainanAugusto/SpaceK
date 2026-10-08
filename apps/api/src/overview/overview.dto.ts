import { createZodDto } from "nestjs-zod";
import { z } from "zod";
import {
  launchDetailSchema,
  launchSummarySchema,
  providerRankingSchema,
  responseMetaSchema,
} from "../common/api-schemas";

export const overviewResponseSchema = z.object({
  nextLaunch: launchDetailSchema.nullable(),
  heroStep: z
    .union([z.literal(0), z.literal(1), z.literal(2), z.literal(3), z.literal(4)])
    .nullable(),
  isFallbackToPast: z.boolean(),
  /**
   * BR-12 — trailing 365 dias, NUNCA "ano corrente": em janeiro o ano corrente
   * anunciaria 100% de sucesso na primeira tela do produto.
   */
  trailing12Months: z.object({
    total: z.number().int(),
    successCount: z.number().int(),
    failureCount: z.number().int(),
    partialFailureCount: z.number().int(),
    successRate: z.number().nullable(),
  }),
  years: z.array(
    z.object({
      year: z.number().int(),
      total: z.number().int(),
      successCount: z.number().int(),
      failureCount: z.number().int(),
      partialFailureCount: z.number().int(),
      isPartialYear: z.boolean(),
    }),
  ),
  topProviders: z.array(providerRankingSchema),
  thisWeek: z.array(launchSummarySchema),
  mapSummary: z.object({ padCount: z.number().int(), countryCount: z.number().int() }),
  meta: responseMetaSchema,
});
export class OverviewResponseDto extends createZodDto(overviewResponseSchema) {}
