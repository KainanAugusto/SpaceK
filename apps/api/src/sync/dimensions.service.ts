import { Injectable, Logger } from "@nestjs/common";
import {
  mapAgencyDetailed,
  mapLauncherConfigurationDetailed,
} from "../spacedevs/spacedevs.mapper";
import { SpaceDevsClient } from "../spacedevs/spacedevs.client";
import { DimensionsRepository } from "./dimensions.repository";
import { SyncRunService } from "./sync-run.service";
import {
  AGENCIES_PAGE_LIMIT,
  BACKFILL_PAGE_LIMIT,
} from "./sync.constants";

const LANE = "dimensions" as const;

export interface DimensionsRunResult {
  rocketConfigsUpserted: number;
  providersUpserted: number;
  requestCount: number;
}

/**
 * Detailed counters require both dimension endpoints. Follow pagination to
 * exhaustion: measured dataset sizes are not permanent page limits. The
 * ledger can pause this weekly pass across hours without resetting offsets.
 */
@Injectable()
export class DimensionsService {
  private readonly logger = new Logger(DimensionsService.name);

  constructor(
    private readonly spaceDevsClient: SpaceDevsClient,
    private readonly repository: DimensionsRepository,
    private readonly syncRunService: SyncRunService,
  ) {}

  async run(options: { force?: boolean } = {}): Promise<DimensionsRunResult> {
    const run = await this.syncRunService.acquire(LANE, { force: options.force });

    let requestCount = 0;
    let rocketConfigsUpserted = 0;
    let providersUpserted = 0;

    try {
      for (let offset = 0; ; offset += BACKFILL_PAGE_LIMIT) {
        const page = await this.spaceDevsClient.listLauncherConfigurations(
          { offset },
          LANE,
        );
        requestCount++;

        for (const item of page.results) {
          await this.repository.upsertRocketConfig(mapLauncherConfigurationDetailed(item));
          rocketConfigsUpserted++;
        }

        await this.syncRunService.updateProgress(run.id, {
          requestCount,
          pagesFetched: requestCount,
          rowsUpserted: rocketConfigsUpserted + providersUpserted,
        });

        if (page.next === null) break;
      }

      for (let offset = 0; ; offset += AGENCIES_PAGE_LIMIT) {
        const page = await this.spaceDevsClient.listAgencies(
          { limit: AGENCIES_PAGE_LIMIT, offset },
          LANE,
        );
        requestCount++;

        for (const item of page.results) {
          await this.repository.upsertProvider(mapAgencyDetailed(item));
          providersUpserted++;
        }

        await this.syncRunService.updateProgress(run.id, {
          requestCount,
          pagesFetched: requestCount,
          rowsUpserted: rocketConfigsUpserted + providersUpserted,
        });

        if (page.next === null) break;
      }

      await this.syncRunService.finish(run.id, {
        status: "success",
        requestCount,
        pagesFetched: requestCount,
        rowsUpserted: rocketConfigsUpserted + providersUpserted,
        rowsFailed: 0,
      });

      this.logger.log(
        JSON.stringify({ event: "dimensions_completed", rocketConfigsUpserted, providersUpserted, requestCount }),
      );

      return { rocketConfigsUpserted, providersUpserted, requestCount };
    } catch (error) {
      await this.syncRunService.finish(run.id, {
        status: "failed",
        requestCount,
        pagesFetched: requestCount,
        rowsUpserted: rocketConfigsUpserted + providersUpserted,
        rowsFailed: 0,
        error: error instanceof Error ? error.message : String(error),
      });
      throw error;
    }
  }
}
