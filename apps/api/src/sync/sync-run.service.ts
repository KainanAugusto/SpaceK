import { Injectable, Logger } from "@nestjs/common";
import type { SyncLane, SyncRun, SyncStatus } from "@prisma/client";
import { PrismaService } from "../prisma/prisma.service";
import { STALE_LOCK_TIMEOUT_MS } from "./sync.constants";

export class SyncRunLockedError extends Error {
  constructor(readonly lane: SyncLane, readonly existingRunId: string) {
    super(`Lane "${lane}" já tem um SyncRun em execução (${existingRunId})`);
    this.name = "SyncRunLockedError";
  }
}

export interface FinishSyncRunInput {
  status: Exclude<SyncStatus, "running">;
  requestCount: number;
  pagesFetched: number;
  rowsUpserted: number;
  rowsFailed: number;
  error?: string | null;
}

/**
 * `SyncRun` é o lock — não Redis, não uma tabela separada. Uma lane em
 * `running` bloqueia outra da mesma lane. Ver ADR 0002 e docs/01-arquitetura.md.
 */
@Injectable()
export class SyncRunService {
  private readonly logger = new Logger(SyncRunService.name);

  constructor(private readonly prisma: PrismaService) {}

  /**
   * Adquire o lock de uma lane. Lança `SyncRunLockedError` se já existe uma
   * corrida `running` e ainda não passou do timeout de takeover — a menos que
   * `force` seja true (uso manual consciente, nunca em script).
   */
  async acquire(
    lane: SyncLane,
    options: { force?: boolean | undefined; now?: Date | undefined } = {},
  ): Promise<SyncRun> {
    const now = options.now ?? new Date();
    const staleBefore = new Date(now.getTime() - STALE_LOCK_TIMEOUT_MS);

    const existing = await this.prisma.syncRun.findFirst({
      where: { lane, status: "running" },
      orderBy: { startedAt: "desc" },
    });

    if (existing) {
      const isStale = existing.startedAt < staleBefore;
      if (!isStale && !options.force) {
        throw new SyncRunLockedError(lane, existing.id);
      }

      if (isStale) {
        this.logger.warn(
          JSON.stringify({ event: "sync_run_takeover", lane, staleRunId: existing.id }),
        );
      }

      await this.prisma.syncRun.update({
        where: { id: existing.id },
        data: {
          status: "failed",
          finishedAt: now,
          error: isStale ? "Takeover: lock parado além de 2h" : "Takeover forçado manualmente",
        },
      });
    }

    return this.prisma.syncRun.create({
      data: { lane, status: "running", startedAt: now },
    });
  }

  async finish(runId: string, input: FinishSyncRunInput, now: Date = new Date()): Promise<void> {
    await this.prisma.syncRun.update({
      where: { id: runId },
      data: { ...input, finishedAt: now },
    });
  }

  /**
   * Atualização parcial, chamada a cada página — sem isto, `/meta/sync`
   * mostra `pagesFetched: 0` para uma corrida de 6h que já processou 30
   * páginas, porque só `finish()` grava progresso. O backfill é a lane onde
   * isso importa: é a única longa o bastante para alguém olhar `/meta/sync`
   * NO MEIO da corrida e esperar ver progresso real, não um placeholder.
   */
  async updateProgress(
    runId: string,
    progress: { requestCount: number; pagesFetched: number; rowsUpserted: number },
  ): Promise<void> {
    await this.prisma.syncRun.update({ where: { id: runId }, data: progress });
  }
}
