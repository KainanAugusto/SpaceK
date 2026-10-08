import { z } from "zod";

const csv = <T extends z.ZodTypeAny>(item: T) =>
  z.preprocess((v) => (typeof v === "string" ? v.split(",") : v), z.array(item));

export const activityStateEnum = z.enum(["active", "dormant", "historical"]);

export const listProvidersQuerySchema = z.object({
  sort: z.enum(["activity", "reliability", "total", "cadence", "momentum"]).default("activity"),
  countryCode: csv(z.string().length(2)).optional(),
  type: z.string().optional(),
  activityState: activityStateEnum.optional(),
  minDecided: z.coerce.number().int().min(0).default(1),
  window: z.enum(["10y", "all"]).default("10y"),
  page: z.coerce.number().int().min(1).default(1),
  pageSize: z.coerce.number().int().min(1).max(100).default(25),
});

export type ListProvidersQuery = z.infer<typeof listProvidersQuerySchema>;
