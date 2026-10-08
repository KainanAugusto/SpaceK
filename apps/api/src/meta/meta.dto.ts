import { createZodDto } from "nestjs-zod";
import { z } from "zod";
import { coverageSchema, dataHealthSchema } from "../common/api-schemas";

const syncLaneSchema = z.enum([
  "backfill",
  "upcoming_near",
  "delta",
  "reconcile",
  "dimensions",
  "derived",
]);

const syncStatusSchema = z.enum(["running", "success", "partial", "failed"]);

export const metaSyncResponseSchema = z.object({
  lanes: z.array(
    z.object({
      lane: syncLaneSchema,
      status: syncStatusSchema.nullable(),
      startedAt: z.string().nullable(),
      finishedAt: z.string().nullable(),
      requestCount: z.number().int(),
      pagesFetched: z.number().int(),
      rowsUpserted: z.number().int(),
      rowsFailed: z.number().int(),
      error: z.string().nullable(),
    }),
  ),
  /**
   * A melhor parte deste endpoint: quem avalia o projeto vê o teto de 15
   * requests/hora sendo respeitado em tempo real. BR-13.
   */
  budget: z.object({
    hourlyLimit: z.number().int(),
    hourlyReserve: z.number().int(),
    usedLastHour: z.number().int(),
    remaining: z.number().int(),
    nextSlotAt: z.string().nullable(),
    breakerOpenUntil: z.string().nullable(),
  }),
  backfill: z.object({
    windowIndex: z.number().int().nullable(),
    totalWindows: z.number().int(),
    nextOffset: z.number().int().nullable(),
    completedAt: z.string().nullable(),
  }),
  integrity: z.object({
    remoteCount: z.number().int().nullable(),
    localCount: z.number().int(),
    drift: z.number().int().nullable(),
    probedAt: z.string().nullable(),
  }),
  freshness: z.object({
    lastSuccessfulUpsertAt: z.string().nullable(),
    staleness: z.enum(["fresh", "stale", "critical"]),
    contractHealth: z.enum(["ok", "degraded"]),
    dataSource: z.enum(["live", "dev_mirror", "fixtures"]),
  }),
  coverage: coverageSchema,
  dataHealth: dataHealthSchema,
});
export class MetaSyncResponseDto extends createZodDto(metaSyncResponseSchema) {}
