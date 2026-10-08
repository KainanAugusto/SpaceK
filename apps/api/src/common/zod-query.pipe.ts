import { Injectable, type PipeTransform } from "@nestjs/common";
import type { ZodType } from "zod";
import { ProblemException } from "./problem.exception";

/**
 * Valida query params com Zod, não com class-validator — convenção do
 * projeto (docs/09). Controller nunca vê `unknown` sem passar por aqui.
 */
@Injectable()
export class ZodQueryPipe<T> implements PipeTransform<unknown, T> {
  constructor(private readonly schema: ZodType<T>) {}

  transform(value: unknown): T {
    const result = this.schema.safeParse(value);
    if (!result.success) {
      throw new ProblemException({
        status: 400,
        code: "VALIDATION_FAILED",
        title: "Validation failed",
        detail: "One or more query parameters are invalid.",
        errors: result.error.issues.map((issue) => ({
          field: issue.path.join(".") || "(root)",
          reason: issue.message,
        })),
      });
    }
    return result.data;
  }
}
