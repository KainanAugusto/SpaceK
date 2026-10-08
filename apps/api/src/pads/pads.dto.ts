import { createZodDto } from "nestjs-zod";
import { z } from "zod";
import {
  launchSummarySchema,
  padRefSchema,
  providerRefSchema,
  responseMetaSchema,
} from "../common/api-schemas";

export const padListResponseSchema = z.object({
  items: z.array(
    z.object({
      pad: padRefSchema,
      launchCount: z.number().int(),
      lastLaunch: z.string().nullable(),
      nextLaunch: z.string().nullable(),
      topProvider: providerRefSchema.nullable(),
    }),
  ),
  /** BR-11 — mapa que descarta ponto em silêncio mente sobre volume. */
  omittedWithoutCoordinates: z.number().int(),
  meta: responseMetaSchema,
});
export class PadListResponseDto extends createZodDto(padListResponseSchema) {}

export const padDetailResponseSchema = z.object({
  pad: padRefSchema,
  launchCount: z.number().int(),
  launchesPerYear: z.array(z.object({ year: z.number().int(), total: z.number().int() })),
  recentLaunches: z.array(launchSummarySchema),
  meta: responseMetaSchema,
});
export class PadDetailResponseDto extends createZodDto(padDetailResponseSchema) {}
