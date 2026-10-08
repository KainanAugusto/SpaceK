import { Injectable, Logger } from "@nestjs/common";
import type { RequestSource, SyncLane } from "@prisma/client";
import { PrismaService } from "../prisma/prisma.service";
import {
  getHourlyLimit,
  getHourlyReserve,
  LL2_BREAKER_FAILURE_THRESHOLD,
  LL2_BREAKER_OPEN_MS,
  LL2_ROLLING_WINDOW_MS,
} from "./spacedevs.constants";
import {
  type BreakerState,
  decideRateLimit,
  INITIAL_BREAKER_STATE,
  isBreakerOpen,
  nextBreakerState,
} from "./rate-limit.rules";
import { SpaceDevsBreakerOpenError } from "./spacedevs.errors";

/**
 * O rate limiter é o ledger (tabela `api_requests`), não um contador em
 * memória. Um contador em memória reseta no restart e fura o orçamento sem
 * ninguém perceber, porque a LL2 não avisa: ela só devolve 429. Ver
 * docs/05-pipeline-de-dados.md e o invariante nº 5 do CLAUDE.md.
 *
 * O circuit breaker É estado em memória, de propósito: perdê-lo num restart
 * só significa "tentar mais uma vez", que é seguro. Não precisa sobreviver ao
 * processo — só o orçamento precisa.
 */
@Injectable()
export class RateLimiterService {
  private readonly logger = new Logger(RateLimiterService.name);
  private breaker: BreakerState = INITIAL_BREAKER_STATE;

  constructor(private readonly prisma: PrismaService) {}

  /**
   * Bloqueia até haver um slot no orçamento, ou lança se o breaker estiver
   * aberto. Chamar antes de todo request `source='http'`.
   */
  async acquire(
    input: { lane: SyncLane; endpoint: string },
    now: () => Date = () => new Date(),
  ): Promise<bigint> {
    const openNow = now();
    if (isBreakerOpen(this.breaker, openNow.getTime())) {
      throw new SpaceDevsBreakerOpenError(
        new Date(this.breaker.openUntilMs as number),
      );
    }

    for (;;) {
      const nowMs = now().getTime();
      if (isBreakerOpen(this.breaker, nowMs)) {
        throw new SpaceDevsBreakerOpenError(new Date(this.breaker.openUntilMs as number));
      }
      // Reserve before opening the connection. A restart or overlapping lane
      // must not erase a request already sent to the provider (BR-13).
      const reservation = await this.prisma.$transaction(async (tx) => {
        await tx.$executeRaw`SELECT pg_advisory_xact_lock(hashtext('spacek.ll2.rate-limit'))`;
        const rows = await tx.apiRequest.findMany({
          where: {
            source: "http",
            requestedAt: { gte: new Date(nowMs - LL2_ROLLING_WINDOW_MS) },
          },
          select: { requestedAt: true },
        });
        const decision = decideRateLimit(
          rows.map((row) => row.requestedAt.getTime()),
          nowMs,
          input.lane === "upcoming_near"
            ? getHourlyLimit()
            : getHourlyLimit() - getHourlyReserve(),
        );
        const request = decision.canProceed
          ? await tx.apiRequest.create({
              data: { ...input, source: "http", requestedAt: new Date(nowMs) },
            })
          : null;
        return { decision, id: request?.id };
      });
      const { decision } = reservation;
      if (reservation.id !== undefined) return reservation.id;

      this.logger.log(
        JSON.stringify({
          event: "rate_limit_wait",
          usedInWindow: decision.usedInWindow,
          waitMs: decision.waitMs,
        }),
      );
      await sleep(decision.waitMs);
    }
  }

  /** Grava o request no ledger. `source='fixture'` não conta para o orçamento. */
  async record(input: {
    lane: SyncLane;
    endpoint: string;
    httpStatus: number | null;
    durationMs: number;
    source: RequestSource;
    reservationId?: bigint | undefined;
  }): Promise<void> {
    const { reservationId, ...data } = input;
    if (reservationId !== undefined) {
      await this.prisma.apiRequest.update({
        where: { id: reservationId },
        data,
      });
    } else {
      await this.prisma.apiRequest.create({ data });
    }

    if (input.source === "http") {
      const outcome =
        input.httpStatus !== null && input.httpStatus < 500 && input.httpStatus !== 429
          ? "success"
          : "failure";
      this.breaker = nextBreakerState(
        this.breaker,
        outcome,
        Date.now(),
        LL2_BREAKER_FAILURE_THRESHOLD,
        LL2_BREAKER_OPEN_MS,
      );
    }
  }

  breakerOpenUntil(): Date | null {
    return this.breaker.openUntilMs !== null
      ? new Date(this.breaker.openUntilMs)
      : null;
  }
}

function sleep(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms));
}
