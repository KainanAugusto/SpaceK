import { createZodDto } from "nestjs-zod";
import { z } from "zod";
import {
  launchDetailSchema,
  launchSummarySchema,
  paginatedSchema,
  responseMetaSchema,
} from "../common/api-schemas";

/**
 * DTOs de resposta. `@ZodResponse` no controller publica o schema no Swagger E
 * faz o compilador provar que o retorno do método casa com ele — é o que
 * fecha o ciclo do `typegen` do apps/web (docs/04-api.md).
 *
 * NOTA: o `ZodSerializerInterceptor` do nestjs-zod NÃO é registrado
 * globalmente, de propósito. Ele parsearia o corpo de toda resposta, e o
 * `EtagInterceptor` responde 304 com corpo `null` — parsear `null` contra o
 * schema quebraria justamente o caminho de cache. A garantia de compilação
 * já cobre a divergência de forma.
 */

export const listLaunchesResponseSchema = paginatedSchema(launchSummarySchema).extend({
  meta: responseMetaSchema,
});
export class ListLaunchesResponseDto extends createZodDto(listLaunchesResponseSchema) {}

export const launchDetailResponseSchema = launchDetailSchema.extend({ meta: responseMetaSchema });
export class LaunchDetailResponseDto extends createZodDto(launchDetailResponseSchema) {}

export const nextLaunchResponseSchema = z.object({
  next: launchDetailSchema.nullable(),
  /** Degrau de BR-09 que respondeu — a UI usa para escolher o rótulo. */
  heroStep: z
    .union([z.literal(0), z.literal(1), z.literal(2), z.literal(3), z.literal(4)])
    .nullable(),
  isFallbackToPast: z.boolean(),
  reason: z.literal("no_upcoming_launch").nullable(),
  meta: responseMetaSchema,
});
export class NextLaunchResponseDto extends createZodDto(nextLaunchResponseSchema) {}

export const timelineResponseSchema = z.object({
  items: z.array(launchSummarySchema),
  window: z.object({ from: z.string(), to: z.string() }),
  meta: responseMetaSchema,
});
export class TimelineResponseDto extends createZodDto(timelineResponseSchema) {}
