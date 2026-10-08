import { Injectable, Logger } from "@nestjs/common";
import {
  mapAgencyDetailed,
  mapLauncherConfigurationDetailed,
} from "../spacedevs/spacedevs.mapper";
import { SpaceDevsClient } from "../spacedevs/spacedevs.client";
import { DimensionsRepository } from "./dimensions.repository";
import { SyncRunService } from "./sync-run.service";
import {
  AGENCIES_MAX_PAGES,
  AGENCIES_PAGE_LIMIT,
  BACKFILL_PAGE_LIMIT,
  LAUNCHER_CONFIGURATIONS_MAX_PAGES,
} from "./sync.constants";

const LANE = "dimensions" as const;

export interface DimensionsRunResult {
  rocketConfigsUpserted: number;
  providersUpserted: number;
  requestCount: number;
}

/**
 * `/launcher_configurations/?mode=detailed` (6 páginas) e
 * `/agencies/?mode=detailed` (7 páginas) — só `mode=detailed` traz os
 * contadores da LL2. Semanal: muda devagar, e ~13 requests é generoso para
 * essa cadência. Ver docs/05.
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
      for (let pageIndex = 0; pageIndex < LAUNCHER_CONFIGURATIONS_MAX_PAGES; pageIndex++) {
        const page = await this.spaceDevsClient.listLauncherConfigurations(
          { offset: pageIndex * BACKFILL_PAGE_LIMIT },
          LANE,
        );
        requestCount++;

        for (const item of page.results) {
          await this.repository.upsertRocketConfig(mapLauncherConfigurationDetailed(item));
          rocketConfigsUpserted++;
        }

        if (page.next === null) break;
      }

      for (let pageIndex = 0; pageIndex < AGENCIES_MAX_PAGES; pageIndex++) {
        const page = await this.spaceDevsClient.listAgencies(
          { limit: AGENCIES_PAGE_LIMIT, offset: pageIndex * AGENCIES_PAGE_LIMIT },
          LANE,
        );
        requestCount++;

        for (const item of page.results) {
          await this.repository.upsertProvider(mapAgencyDetailed(item));
          providersUpserted++;
        }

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
