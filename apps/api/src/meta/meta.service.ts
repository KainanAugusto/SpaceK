import { Injectable } from "@nestjs/common";
import type { SyncLane, SyncStatus } from "@prisma/client";
import { PrismaService } from "../prisma/prisma.service";
import { countDataHealth } from "../common/data-health.util";
import { getLastSuccessfulUpsertAt } from "../common/last-successful-sync.util";
import { computeCoverage, type Coverage } from "./rules/coverage";
import { classifyStaleness, type Staleness } from "./rules/staleness";
import { RateLimiterService } from "../spacedevs/rate-limiter.service";
import { getHourlyLimit, getHourlyReserve } from "../spacedevs/spacedevs.constants";

const LANES: SyncLane[] = [
  "backfill",
  "upcoming_near",
  "delta",
  "reconcile",
  "dimensions",
  "derived",
];

/** Total de páginas do backfill: 7.964 lançamentos / 100 por página. Ver docs/05. */
const BACKFILL_TOTAL_WINDOWS = 80;

export interface SyncLaneReport {
  lane: SyncLane;
  status: SyncStatus | null;
  startedAt: string | null;
  finishedAt: string | null;
  requestCount: number;
  pagesFetched: number;
  rowsUpserted: number;
  rowsFailed: number;
  error: string | null;
}

export interface MetaSyncReport {
  lanes: SyncLaneReport[];
  budget: {
    hourlyLimit: number;
    hourlyReserve: number;
    usedLastHour: number;
    remaining: number;
    nextSlotAt: string | null;
    breakerOpenUntil: string | null;
  };
  backfill: {
    windowIndex: number | null;
    totalWindows: number;
    nextOffset: number | null;
    completedAt: string | null;
  };
  integrity: {
    remoteCount: number | null;
    localCount: number;
    drift: number | null;
    probedAt: string | null;
  };
  freshness: {
    lastSuccessfulUpsertAt: string | null;
    staleness: Staleness;
    contractHealth: "ok" | "degraded";
    dataSource: "live" | "dev_mirror" | "fixtures";
  };
  coverage: Coverage;
  dataHealth: {
    orphanCount: number;
    missingPadCoords: number;
    missingOrbit: number;
  };
}

@Injectable()
export class MetaService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly rateLimiter: RateLimiterService,
  ) {}

  async getSyncReport(now: Date = new Date()): Promise<MetaSyncReport> {
    const hourlyLimit = getHourlyLimit();
    const hourlyReserve = getHourlyReserve();
    const dataSource = this.readDataSource();

    const oneHourAgo = new Date(now.getTime() - 3_600_000);

    const [lanes, usedLastHour, backfillCursor, launchAggregate, launchCount, dataHealth, integrityProbe] =
      await Promise.all([
        this.latestRunPerLane(),
        // Só `http` conta para o orçamento. Fixture é custo zero. BR-13
        this.prisma.apiRequest.count({
          where: { source: "http", requestedAt: { gte: oneHourAgo } },
        }),
        this.prisma.syncCursor.findUnique({ where: { lane: "backfill" } }),
        this.prisma.launch.aggregate({ _min: { net: true }, _max: { net: true } }),
        this.prisma.launch.count(),
        countDataHealth(this.prisma, now),
        this.prisma.integrityProbe.findUnique({ where: { id: 1 } }),
      ]);

    const lastSuccessfulUpsertAt = await getLastSuccessfulUpsertAt(this.prisma);

    const remaining = Math.max(0, hourlyLimit - usedLastHour);

    return {
      lanes,
      budget: {
        hourlyLimit,
        hourlyReserve,
        usedLastHour,
        remaining,
        nextSlotAt: remaining > 0 ? null : await this.nextSlotAt(oneHourAgo),
        breakerOpenUntil: this.rateLimiter.breakerOpenUntil()?.toISOString() ?? null,
      },
      backfill: {
        windowIndex: backfillCursor?.windowIndex ?? null,
        totalWindows: BACKFILL_TOTAL_WINDOWS,
        nextOffset: backfillCursor?.nextOffset ?? null,
        completedAt: backfillCursor?.completedAt?.toISOString() ?? null,
      },
      integrity: {
        remoteCount: integrityProbe?.remoteCount ?? null,
        localCount: launchCount,
        drift: integrityProbe?.drift ?? null,
        probedAt: integrityProbe?.probedAt.toISOString() ?? null,
      },
      freshness: {
        lastSuccessfulUpsertAt: lastSuccessfulUpsertAt?.toISOString() ?? null,
        staleness: classifyStaleness(lastSuccessfulUpsertAt, now),
        contractHealth: lanes.some((l) => l.status === "failed") ? "degraded" : "ok",
        dataSource,
      },
      coverage: computeCoverage({
        launchCount,
        expectedCount: integrityProbe?.remoteCount ?? null,
        fromNet: launchAggregate._min.net ?? null,
        toNet: launchAggregate._max.net ?? null,
        backfillCompletedAt: backfillCursor?.completedAt ?? null,
      }),
      dataHealth,
    };
  }

  private readDataSource(): "live" | "dev_mirror" | "fixtures" {
    const raw = (process.env.SYNC_DATA_SOURCE ?? "LIVE").toUpperCase();
    if (raw === "DEV_MIRROR") return "dev_mirror";
    if (raw === "FIXTURES") return "fixtures";
    return "live";
  }

  /** Uma linha por lane, sempre — lane que nunca rodou aparece com status null. */
  private async latestRunPerLane(): Promise<SyncLaneReport[]> {
    const runs = await Promise.all(
      LANES.map((lane) =>
        this.prisma.syncRun.findFirst({ where: { lane }, orderBy: { startedAt: "desc" } }),
      ),
    );

    return LANES.map((lane, i) => {
      const run = runs[i];
      return {
        lane,
        status: run?.status ?? null,
        startedAt: run?.startedAt.toISOString() ?? null,
        finishedAt: run?.finishedAt?.toISOString() ?? null,
        requestCount: run?.requestCount ?? 0,
        pagesFetched: run?.pagesFetched ?? 0,
        rowsUpserted: run?.rowsUpserted ?? 0,
        rowsFailed: run?.rowsFailed ?? 0,
        error: run?.error ?? null,
      };
    });
  }

  private async nextSlotAt(oneHourAgo: Date): Promise<string | null> {
    const oldest = await this.prisma.apiRequest.findFirst({
      where: { source: "http", requestedAt: { gte: oneHourAgo } },
      orderBy: { requestedAt: "asc" },
    });
    if (!oldest) return null;
    return new Date(oldest.requestedAt.getTime() + 3_600_000).toISOString();
  }

}
