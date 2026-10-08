import { Injectable, Logger } from "@nestjs/common";
import { mapLaunch } from "../spacedevs/spacedevs.mapper";
import { SpaceDevsClient } from "../spacedevs/spacedevs.client";
import { IngestRepository } from "./ingest.repository";
import { SyncRunService } from "./sync-run.service";

const LANE = "upcoming_near" as const;

/**
 * One request every 15 minutes for the nearest 100 launches. Schedule and
 * status changes reach the hero on this cadence without involving browser
 * requests in ingestion (BR-09). See docs/05.
 */
@Injectable()
export class UpcomingNearService {
  private readonly logger = new Logger(UpcomingNearService.name);

  constructor(
    private readonly spaceDevsClient: SpaceDevsClient,
    private readonly ingestRepository: IngestRepository,
    private readonly syncRunService: SyncRunService,
  ) {}

  async run(options: { force?: boolean } = {}): Promise<{ rowsUpserted: number }> {
    const run = await this.syncRunService.acquire(LANE, { force: options.force });

    try {
      const page = await this.spaceDevsClient.listUpcomingLaunches({}, LANE);
      const mapped = page.results.map(mapLaunch);
      const rowsUpserted = await this.ingestRepository.upsertPage(mapped);

      await this.syncRunService.finish(run.id, {
        status: "success",
        requestCount: 1,
        pagesFetched: 1,
        rowsUpserted,
        rowsFailed: 0,
      });

      this.logger.log(JSON.stringify({ event: "upcoming_near_completed", rowsUpserted }));
      return { rowsUpserted };
    } catch (error) {
      await this.syncRunService.finish(run.id, {
        status: "failed",
        requestCount: 1,
        pagesFetched: 0,
        rowsUpserted: 0,
        rowsFailed: 0,
        error: error instanceof Error ? error.message : String(error),
      });
      throw error;
    }
  }
}
