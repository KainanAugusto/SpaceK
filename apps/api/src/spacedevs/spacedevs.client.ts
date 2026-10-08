import { Injectable, Logger } from "@nestjs/common";
import type { SyncLane } from "@prisma/client";
import type { z } from "zod";
import { computeBackoffMs, parseRetryAfterMs } from "./rate-limit.rules";
import { RateLimiterService } from "./rate-limiter.service";
import {
  agenciesPageSchema,
  launcherConfigurationsPageSchema,
  launchesPageSchema,
} from "./spacedevs.schemas";
import {
  LL2_BACKOFF_BASE_MS,
  LL2_BACKOFF_MAX_MS,
  LL2_MAX_RETRIES,
  LL2_PAGE_LIMIT,
} from "./spacedevs.constants";
import {
  SpaceDevsContractError,
  SpaceDevsTransportConfigError,
  SpaceDevsUnavailableError,
} from "./spacedevs.errors";
import type { SpaceDevsTransport } from "./transport/transport.interface";

export interface ListLaunchesParams {
  limit?: number;
  offset?: number;
  mode?: "list" | "normal" | "detailed";
  ordering?: string;
  net__gte?: string;
  net__lte?: string;
  last_updated__gte?: string;
}

export interface ListDimensionParams {
  limit?: number;
  offset?: number;
  mode?: "list" | "normal" | "detailed";
}

/**
 * O único ponto do código que conhece o shape de resposta da LL2. Compõe
 * rate limiter (orçamento) + transport (rede ou fixture) + Zod (contrato).
 * Ver docs/01-arquitetura.md — regra de dependência nº1.
 */
@Injectable()
export class SpaceDevsClient {
  private readonly logger = new Logger(SpaceDevsClient.name);

  constructor(
    private readonly transport: SpaceDevsTransport,
    private readonly rateLimiter: RateLimiterService,
  ) {}

  listLaunches(params: ListLaunchesParams, lane: SyncLane) {
    return this.requestPage(
      "launches/",
      { limit: LL2_PAGE_LIMIT, mode: "normal", ...params },
      launchesPageSchema,
      lane,
    );
  }

  /** `/launches/upcoming/` — endpoint dedicado, não um filtro sobre `/launches/`. */
  listUpcomingLaunches(params: ListLaunchesParams, lane: SyncLane) {
    return this.requestPage(
      "launches/upcoming/",
      { limit: LL2_PAGE_LIMIT, mode: "normal", ...params },
      launchesPageSchema,
      lane,
    );
  }

  listLauncherConfigurations(params: ListDimensionParams, lane: SyncLane) {
    return this.requestPage(
      "launcher_configurations/",
      { limit: LL2_PAGE_LIMIT, mode: "detailed", ...params },
      launcherConfigurationsPageSchema,
      lane,
    );
  }

  listAgencies(params: ListDimensionParams, lane: SyncLane) {
    return this.requestPage(
      "agencies/",
      { limit: LL2_PAGE_LIMIT, mode: "detailed", ...params },
      agenciesPageSchema,
      lane,
    );
  }

  private async requestPage<T extends z.ZodTypeAny>(
    path: string,
    params: Record<string, string | number | undefined>,
    schema: T,
    lane: SyncLane,
  ): Promise<z.infer<T>> {
    let lastError: unknown;

    for (let attempt = 0; attempt <= LL2_MAX_RETRIES; attempt++) {
      const reservationId =
        this.transport.source === "http"
          ? await this.rateLimiter.acquire({ lane, endpoint: path })
          : undefined;

      const startedAt = Date.now();
      let recorded = false;
      try {
        const response = await this.transport.get(path, params);
        const durationMs = Date.now() - startedAt;

        await this.rateLimiter.record({
          lane,
          endpoint: path,
          httpStatus: response.status,
          durationMs,
          source: this.transport.source,
          reservationId,
        });
        recorded = true;

        if (response.status === 429) {
          const retryAfterMs = parseRetryAfterMs(
            response.header("Retry-After"),
            Date.now(),
          );
          const waitMs =
            retryAfterMs ??
            computeBackoffMs(attempt, LL2_BACKOFF_BASE_MS, LL2_BACKOFF_MAX_MS);
          this.logger.warn(
            JSON.stringify({ event: "ll2_429", path, attempt, waitMs }),
          );
          lastError = new SpaceDevsUnavailableError("HTTP 429");
          if (attempt < LL2_MAX_RETRIES) await sleep(waitMs);
          continue;
        }

        if (response.status >= 500) {
          throw new SpaceDevsUnavailableError(`HTTP ${response.status}`);
        }

        const body = await response.json();
        const parsed = schema.safeParse(body);
        if (!parsed.success) {
          // Contrato mudou — não é erro de rede, é erro de forma. Não faz
          // sentido retentar; a próxima tentativa vai receber o mesmo shape.
          throw new SpaceDevsContractError(path, parsed.error);
        }

        return parsed.data;
      } catch (error) {
        lastError = error;

        // Erro de forma (contrato mudou) ou de configuração de teste (fixture
        // mal montada/esgotada): determinístico, retentar não ajuda. Propaga
        // na hora, sem consumir orçamento nem esperar backoff.
        if (error instanceof SpaceDevsContractError) throw error;
        if (error instanceof SpaceDevsTransportConfigError) throw error;

        if (!recorded)
          await this.rateLimiter.record({
            lane,
            endpoint: path,
            httpStatus: null,
            durationMs: Date.now() - startedAt,
            source: this.transport.source,
            reservationId,
          });

        if (attempt < LL2_MAX_RETRIES) {
          const waitMs = computeBackoffMs(
            attempt,
            LL2_BACKOFF_BASE_MS,
            LL2_BACKOFF_MAX_MS,
          );
          this.logger.warn(
            JSON.stringify({
              event: "ll2_retry",
              path,
              attempt,
              waitMs,
              error: String(error),
            }),
          );
          await sleep(waitMs);
        }
      }
    }

    throw new SpaceDevsUnavailableError(lastError);
  }
}

function sleep(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms));
}
