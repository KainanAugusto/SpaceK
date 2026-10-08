import { z } from "zod";

const csv = <T extends z.ZodTypeAny>(item: T) =>
  z.preprocess((v) => (typeof v === "string" ? v.split(",") : v), z.array(item));

export const analyticsFiltersSchema = z.object({
  fromYear: z.coerce.number().int().optional(),
  toYear: z.coerce.number().int().optional(),
  providerId: csv(z.coerce.number().int()).optional(),
  countryCode: csv(z.string().length(2)).optional(),
  rocketConfigId: csv(z.coerce.number().int()).optional(),
  orbitId: z.union([z.literal("none"), csv(z.coerce.number().int())]).optional(),
});

export type AnalyticsFilters = z.infer<typeof analyticsFiltersSchema>;

export const analyticsProvidersQuerySchema = analyticsFiltersSchema.extend({
  limit: z.coerce.number().int().min(1).max(50).default(15),
});

export type AnalyticsProvidersQuery = z.infer<typeof analyticsProvidersQuerySchema>;
