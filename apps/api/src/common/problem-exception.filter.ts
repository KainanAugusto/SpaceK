import {
  type ArgumentsHost,
  Catch,
  type ExceptionFilter,
  HttpException,
  Logger,
} from "@nestjs/common";
import { randomUUID } from "node:crypto";
import type { Request, Response } from "express";
import {
  ProblemException,
  problemType,
  type ProblemCode,
  type ProblemDetails,
} from "./problem.exception";

/** Serializa toda exceção em RFC 7807. Registrado globalmente em main.ts. */
@Catch()
export class ProblemExceptionFilter implements ExceptionFilter {
  private readonly logger = new Logger(ProblemExceptionFilter.name);

  catch(exception: unknown, host: ArgumentsHost): void {
    const ctx = host.switchToHttp();
    const request = ctx.getRequest<Request>();
    const response = ctx.getResponse<Response>();

    const suppliedId = request.headers["x-request-id"];
    const requestId =
      typeof suppliedId === "string" && /^[a-zA-Z0-9_-]{1,64}$/.test(suppliedId)
        ? suppliedId
        : randomUUID().slice(0, 8);
    const instance = request.originalUrl ?? request.url;

    const problem = this.toProblem(exception, instance, requestId);

    if (problem.status >= 500) {
      this.logger.error(
        JSON.stringify({ event: "unhandled_exception", requestId, instance }),
        exception instanceof Error ? exception.stack : undefined,
      );
    }

    response
      .status(problem.status)
      .setHeader("x-request-id", requestId)
      .setHeader("content-type", "application/problem+json")
      .json(problem);
  }

  private toProblem(
    exception: unknown,
    instance: string,
    requestId: string,
  ): ProblemDetails {
    if (exception instanceof ProblemException) {
      return exception.toProblem(instance, requestId);
    }

    // Exceção do Nest que não passou por ProblemException — tipicamente rota
    // inexistente. Um 404 aqui é "essa rota não existe", NUNCA um 404 de recurso:
    // mapear para LAUNCH_NOT_FOUND mentiria sobre o que o cliente pediu.
    if (exception instanceof HttpException) {
      const status = exception.getStatus();
      const code: ProblemCode =
        status === 404 ? "ROUTE_NOT_FOUND" : "INTERNAL_ERROR";
      return {
        type: problemType(code),
        status,
        code,
        title: status === 404 ? "Route not found" : "Internal error",
        detail: exception.message,
        instance,
        requestId,
      };
    }

    return {
      type: problemType("INTERNAL_ERROR"),
      status: 500,
      code: "INTERNAL_ERROR",
      title: "Internal error",
      detail: "An unexpected error occurred.",
      instance,
      requestId,
    };
  }
}
