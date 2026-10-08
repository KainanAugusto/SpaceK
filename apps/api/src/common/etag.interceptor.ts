import { createHash } from "node:crypto";
import {
  type CallHandler,
  type ExecutionContext,
  Injectable,
  type NestInterceptor,
} from "@nestjs/common";
import type { Request, Response } from "express";
import { type Observable, of } from "rxjs";
import { PrismaService } from "../prisma/prisma.service";
import { getLastSuccessfulUpsertAt } from "./last-successful-sync.util";

/**
 * O banco é imutável entre syncs — isso torna o ETag EXATO, não uma
 * aproximação. `If-None-Match` casando devolve 304 sem rodar a query
 * principal da rota: a única consulta feita aqui é a leitura barata de
 * "quando foi o último upsert", não a query de negócio do handler.
 */
@Injectable()
export class EtagInterceptor implements NestInterceptor {
  constructor(private readonly prisma: PrismaService) {}

  async intercept(context: ExecutionContext, next: CallHandler): Promise<Observable<unknown>> {
    const request = context.switchToHttp().getRequest<Request>();
    const response = context.switchToHttp().getResponse<Response>();

    const lastSync = await getLastSuccessfulUpsertAt(this.prisma);
    const epoch = lastSync?.getTime() ?? 0;
    const routeKey = request.route?.path ?? request.path;
    const queryHash = createHash("sha1")
      .update(JSON.stringify(request.query ?? {}))
      .digest("hex")
      .slice(0, 12);
    const etag = `W/"${epoch}-${routeKey}-${queryHash}"`;

    response.setHeader("ETag", etag);

    if (request.headers["if-none-match"] === etag) {
      response.status(304);
      return of(null);
    }

    return next.handle();
  }
}
