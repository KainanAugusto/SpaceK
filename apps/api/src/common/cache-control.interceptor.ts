import {
  type CallHandler,
  type ExecutionContext,
  Injectable,
  type NestInterceptor,
} from "@nestjs/common";
import type { Response } from "express";
import type { Observable } from "rxjs";

/**
 * `Cache-Control` por rota, per docs/04-api.md. O banco é imutável entre
 * syncs, então estes valores são conservadores de propósito — a rota quente
 * (herói) ganha o TTL mais curto porque é o único lugar onde um `net` velho
 * é visível.
 */
@Injectable()
export class CacheControlInterceptor implements NestInterceptor {
  constructor(private readonly value: string) {}

  intercept(context: ExecutionContext, next: CallHandler): Observable<unknown> {
    const response = context.switchToHttp().getResponse<Response>();
    response.setHeader("Cache-Control", this.value);
    response.setHeader("Vary", "Accept-Encoding");
    return next.handle();
  }
}

export const CACHE_HOT = new CacheControlInterceptor("public, max-age=60, stale-while-revalidate=300");
export const CACHE_LIST = new CacheControlInterceptor("public, max-age=300, stale-while-revalidate=1800");
export const CACHE_DETAIL = new CacheControlInterceptor("public, max-age=300, stale-while-revalidate=3600");
export const CACHE_AGGREGATE = new CacheControlInterceptor(
  "public, max-age=1800, stale-while-revalidate=86400",
);
export const CACHE_FACETS = new CacheControlInterceptor("public, max-age=86400");
export const CACHE_NONE = new CacheControlInterceptor("no-store");
