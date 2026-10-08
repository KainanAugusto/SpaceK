import { createZodDto } from "nestjs-zod";
import { z } from "zod";
import {
  launchStatusSchema,
  orbitRefSchema,
  providerRefSchema,
  rocketRefSchema,
} from "../common/api-schemas";

/**
 * Sem `meta`: `/facets` é vocabulário de filtro, não afirmação sobre o corpus
 * — não há amostra para declarar. Ver docs/04-api.md.
 */
export const facetsResponseSchema = z.object({
  providers: z.array(providerRefSchema),
  rockets: z.array(rocketRefSchema),
  orbits: z.array(orbitRefSchema),
  countries: z.array(z.object({ code: z.string(), padCount: z.number().int() })),
  statuses: z.array(launchStatusSchema),
  yearRange: z.object({ from: z.number().int(), to: z.number().int() }),
});
export class FacetsResponseDto extends createZodDto(facetsResponseSchema) {}
