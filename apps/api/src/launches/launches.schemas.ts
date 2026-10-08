import { z } from "zod";
import {
  THIS_WEEK_LOOKAHEAD_DAYS,
  THIS_WEEK_LOOKBACK_DAYS,
} from "../intelligence/constants";

const csv = <T extends z.ZodTypeAny>(item: T) =>
  z.preprocess(
    (v) => (typeof v === "string" ? v.split(",") : v),
    z.array(item).min(1).max(50),
  );

export const launchStatusEnum = z.enum([
  "go",
  "tbd",
  "tbc",
  "hold",
  "in_flight",
  "success",
  "failure",
  "partial_failure",
]);

export const listLaunchesQuerySchema = z.object({
  q: z.string().min(2).max(200).optional(),
  year: z.coerce.number().int().optional(),
  from: z.coerce.date().optional(),
  to: z.coerce.date().optional(),
  providerId: csv(z.coerce.number().int().nonnegative()).optional(),
  countryCode: csv(z.string().length(2)).optional(),
  rocketConfigId: csv(z.coerce.number().int().nonnegative()).optional(),
  orbitId: z
    .union([z.literal("none"), csv(z.coerce.number().int().nonnegative())])
    .optional(),
  padId: csv(z.coerce.number().int().nonnegative()).optional(),
  status: csv(launchStatusEnum).optional(),
  outcome: z.enum(["decided", "pending"]).optional(),
  sort: z.enum(["-net", "net", "name", "relevance"]).default("-net"),
  page: z.coerce.number().int().min(1).default(1),
  pageSize: z.coerce.number().int().min(1).max(100).default(25),
});

export type ListLaunchesQuery = z.infer<typeof listLaunchesQuerySchema>;

export const timelineQuerySchema = z.object({
  lookbackDays: z.coerce
    .number()
    .int()
    .min(0)
    .max(14)
    .default(THIS_WEEK_LOOKBACK_DAYS),
  lookaheadDays: z.coerce
    .number()
    .int()
    .min(0)
    .max(30)
    .default(THIS_WEEK_LOOKAHEAD_DAYS),
});

export type TimelineQuery = z.infer<typeof timelineQuerySchema>;
