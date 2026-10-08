import { z } from "zod";
import { launchStatusEnum } from "../launches/launches.schemas";

const csv = <T extends z.ZodTypeAny>(item: T) =>
  z.preprocess((v) => (typeof v === "string" ? v.split(",") : v), z.array(item));

export const listPadsQuerySchema = z.object({
  year: z.coerce.number().int().optional(),
  providerId: csv(z.coerce.number().int()).optional(),
  status: csv(launchStatusEnum).optional(),
  countryCode: csv(z.string().length(2)).optional(), // país do SÍTIO — BR-07
  minLaunches: z.coerce.number().int().min(1).default(1),
});

export type ListPadsQuery = z.infer<typeof listPadsQuerySchema>;
