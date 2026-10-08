import { HttpException } from "@nestjs/common";

/**
 * Códigos de erro do contrato. Ver docs/04-api.md.
 *
 * Não existe SPACEDEVS_UNAVAILABLE por construção: o caminho de leitura não
 * alcança a LL2, então indisponibilidade da fonte é estruturalmente incapaz de
 * gerar 5xx. Ver docs/01-arquitetura.md.
 */
export type ProblemCode =
  | "VALIDATION_FAILED"
  | "ROUTE_NOT_FOUND"
  | "YEAR_OUT_OF_RANGE"
  | "CONFLICTING_FILTERS"
  | "LAUNCH_NOT_FOUND"
  | "PROVIDER_NOT_FOUND"
  | "PAD_NOT_FOUND"
  | "DATABASE_UNAVAILABLE"
  | "INTERNAL_ERROR";

export interface ProblemDetails {
  type: string;
  status: number;
  code: ProblemCode;
  title: string;
  detail: string;
  instance?: string;
  requestId?: string;
  errors?: { field: string; reason: string }[];
}

const PROBLEM_BASE_URL = "https://spacek.dev/problems";

/** URL canônica do tipo de problema. Uma montagem só, usada pela exceção e pelo filtro. */
export function problemType(code: ProblemCode): string {
  return `${PROBLEM_BASE_URL}/${code.toLowerCase().replace(/_/g, "-")}`;
}

/** Exceção que serializa em application/problem+json (RFC 7807). */
export class ProblemException extends HttpException {
  readonly code: ProblemCode;
  readonly title: string;
  readonly detail: string;
  readonly errors?: { field: string; reason: string }[];

  constructor(args: {
    status: number;
    code: ProblemCode;
    title: string;
    detail: string;
    errors?: { field: string; reason: string }[];
  }) {
    super(args.detail, args.status);
    this.code = args.code;
    this.title = args.title;
    this.detail = args.detail;
    if (args.errors) this.errors = args.errors;
  }

  toProblem(instance: string, requestId: string): ProblemDetails {
    const problem: ProblemDetails = {
      type: problemType(this.code),
      status: this.getStatus(),
      code: this.code,
      title: this.title,
      detail: this.detail,
      instance,
      requestId,
    };
    if (this.errors) problem.errors = this.errors;
    return problem;
  }

  static notFound(
    code: Extract<ProblemCode, `${string}_NOT_FOUND`>,
    resource: string,
    slug: string,
  ): ProblemException {
    return new ProblemException({
      status: 404,
      code,
      title: `${resource} not found`,
      detail: `No ${resource.toLowerCase()} matches the slug "${slug}".`,
    });
  }

  static conflictingFilters(detail: string): ProblemException {
    return new ProblemException({
      status: 400,
      code: "CONFLICTING_FILTERS",
      title: "Conflicting filters",
      detail,
    });
  }
}
