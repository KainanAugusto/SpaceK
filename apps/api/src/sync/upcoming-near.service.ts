import { Injectable, Logger } from "@nestjs/common";
import { mapLaunch } from "../spacedevs/spacedevs.mapper";
import { SpaceDevsClient } from "../spacedevs/spacedevs.client";
import { IngestRepository } from "./ingest.repository";
import { SyncRunService } from "./sync-run.service";

const LANE = "upcoming_near" as const;

/**
 * 1 request por hora: `/launches/upcoming/?limit=100&mode=normal`. Os ~100
 * mais próximos são os que mudam constantemente (status tbd->go, net
 * remarcado) — é o que garante que o `net` do herói (BR-09) nunca passa de
 * uma hora de idade. Ver docs/05.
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
