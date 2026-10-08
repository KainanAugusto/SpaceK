import { Injectable, Logger } from "@nestjs/common";
import { PrismaService } from "../prisma/prisma.service";
import { mapLaunch } from "../spacedevs/spacedevs.mapper";
import { SpaceDevsClient } from "../spacedevs/spacedevs.client";
import { IngestRepository } from "./ingest.repository";
import { SyncRunService } from "./sync-run.service";
import { BACKFILL_PAGE_LIMIT, RECONCILE_YEAR_RESCAN_MAX_PAGES } from "./sync.constants";

const LANE = "reconcile" as const;

export interface ReconcileRunResult {
  remoteCount: number;
  localCount: number;
  drift: number;
  requestCount: number;
  rowsUpserted: number;
}

/**
 * Sonda `?limit=1` -> `count` real da LL2, comparado com o nosso ->
 * `integrity.drift`. Drift ≠ 0 em regime permanente significa que perdemos
 * linha. Mais uma revarredura do ano corrente por `net__gte`/`net__lte`, que
 * corrige linha antiga alterada sem o `last_updated` ter mudado. Ver
 * docs/05.
 */
@Injectable()
export class ReconcileService {
  private readonly logger = new Logger(ReconcileService.name);

  constructor(
    private readonly spaceDevsClient: SpaceDevsClient,
    private readonly ingestRepository: IngestRepository,
    private readonly syncRunService: SyncRunService,
    private readonly prisma: PrismaService,
  ) {}

  async run(options: { force?: boolean } = {}, now: Date = new Date()): Promise<ReconcileRunResult> {
    const run = await this.syncRunService.acquire(LANE, { force: options.force });

    let requestCount = 0;
    let rowsUpserted = 0;

    try {
      const probe = await this.spaceDevsClient.listLaunches({ limit: 1 }, LANE);
      requestCount++;
      const remoteCount = probe.count;

      const localCount = await this.prisma.launch.count();
      const drift = remoteCount - localCount;

      await this.prisma.integrityProbe.upsert({
        where: { id: 1 },
        create: { id: 1, remoteCount, localCount, drift, probedAt: now },
        update: { remoteCount, localCount, drift, probedAt: now },
      });

      const yearStart = new Date(Date.UTC(now.getUTCFullYear(), 0, 1));
      const yearEnd = new Date(Date.UTC(now.getUTCFullYear() + 1, 0, 1));

      for (let pageIndex = 0; pageIndex < RECONCILE_YEAR_RESCAN_MAX_PAGES; pageIndex++) {
        const page = await this.spaceDevsClient.listLaunches(
          {
            net__gte: yearStart.toISOString(),
            net__lte: yearEnd.toISOString(),
            ordering: "net",
            offset: pageIndex * BACKFILL_PAGE_LIMIT,
          },
          LANE,
        );
        requestCount++;

        const mapped = page.results.map(mapLaunch);
        rowsUpserted += await this.ingestRepository.upsertPage(mapped);

        if (page.next === null) break;
      }

      await this.syncRunService.finish(run.id, {
        status: "success",
        requestCount,
        pagesFetched: requestCount,
        rowsUpserted,
        rowsFailed: 0,
      });

      if (drift !== 0) {
        this.logger.warn(JSON.stringify({ event: "reconcile_drift_detected", remoteCount, localCount, drift }));
      }
      this.logger.log(JSON.stringify({ event: "reconcile_completed", remoteCount, localCount, drift, requestCount }));

      return { remoteCount, localCount, drift, requestCount, rowsUpserted };
    } catch (error) {
      await this.syncRunService.finish(run.id, {
        status: "failed",
        requestCount,
        pagesFetched: requestCount,
        rowsUpserted,
        rowsFailed: 0,
        error: error instanceof Error ? error.message : String(error),
      });
      throw error;
    }
  }
}
