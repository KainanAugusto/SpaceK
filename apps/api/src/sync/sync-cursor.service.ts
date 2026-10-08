import { Injectable } from "@nestjs/common";
import type { SyncCursor, SyncLane } from "@prisma/client";
import { PrismaService } from "../prisma/prisma.service";
import { BACKFILL_PAGE_LIMIT } from "./sync.constants";

/**
 * Estado do backfill: só `nextOffset` é a fonte de verdade. `windowIndex` é
 * `nextOffset / limit`, guardado só para leitura amigável em GET /meta/sync —
 * as duas colunas são sempre escritas juntas nesta classe, nunca definidas
 * independentemente, para não abrir espaço para divergirem.
 */
@Injectable()
export class SyncCursorService {
  constructor(private readonly prisma: PrismaService) {}

  async read(lane: SyncLane): Promise<SyncCursor | null> {
    return this.prisma.syncCursor.findUnique({ where: { lane } });
  }

  /** offset de onde retomar: o persistido, ou 0 se a lane nunca rodou. */
  async currentOffset(lane: SyncLane): Promise<number> {
    const cursor = await this.read(lane);
    return cursor?.nextOffset ?? 0;
  }

  async advance(lane: SyncLane, nextOffset: number): Promise<void> {
    await this.prisma.syncCursor.upsert({
      where: { lane },
      create: { lane, nextOffset, windowIndex: Math.floor(nextOffset / BACKFILL_PAGE_LIMIT) },
      update: { nextOffset, windowIndex: Math.floor(nextOffset / BACKFILL_PAGE_LIMIT) },
    });
  }

  async markCompleted(lane: SyncLane, now: Date = new Date()): Promise<void> {
    await this.prisma.syncCursor.update({ where: { lane }, data: { completedAt: now } });
  }

  /** `--window=N` explícito: reposiciona o cursor antes de rodar. Uso manual. */
  async overrideOffset(lane: SyncLane, offset: number): Promise<void> {
    await this.prisma.syncCursor.upsert({
      where: { lane },
      create: {
        lane,
        nextOffset: offset,
        windowIndex: Math.floor(offset / BACKFILL_PAGE_LIMIT),
        completedAt: null,
      },
      update: {
        nextOffset: offset,
        windowIndex: Math.floor(offset / BACKFILL_PAGE_LIMIT),
        completedAt: null,
      },
    });
  }

  /** Marca d'água da lane `delta`. `null` se a lane nunca completou um passe. */
  async readWatermark(lane: SyncLane): Promise<Date | null> {
    const cursor = await this.read(lane);
    return cursor?.watermark ?? null;
  }

  /**
   * Só chamar quando o passe ESGOTOU as páginas disponíveis. Avançar depois
   * de um passe truncado perde dado para sempre, e nada levanta erro — ver
   * docs/05-pipeline-de-dados.md, "delta".
   */
  async advanceWatermark(lane: SyncLane, watermark: Date): Promise<void> {
    await this.prisma.syncCursor.upsert({
      where: { lane },
      create: { lane, watermark },
      update: { watermark },
    });
  }
}
