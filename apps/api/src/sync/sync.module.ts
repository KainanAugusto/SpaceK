import { Module } from "@nestjs/common";
import { SpaceDevsModule } from "../spacedevs/spacedevs.module";
import { DeltaService } from "./delta.service";
import { DerivedService } from "./derived.service";
import { DimensionsRepository } from "./dimensions.repository";
import { DimensionsService } from "./dimensions.service";
import { IngestRepository } from "./ingest.repository";
import { ReconcileService } from "./reconcile.service";
import { SyncCursorService } from "./sync-cursor.service";
import { SyncRunService } from "./sync-run.service";
import { SyncScheduler } from "./sync.scheduler";
import { UpcomingNearService } from "./upcoming-near.service";
import { ProviderStatsRepository } from "../providers/provider-stats.repository";

@Module({
  imports: [SpaceDevsModule],
  providers: [
    IngestRepository,
    DimensionsRepository,
    ProviderStatsRepository,
    SyncCursorService,
    SyncRunService,
    UpcomingNearService,
    DeltaService,
    ReconcileService,
    DimensionsService,
    DerivedService,
    SyncScheduler,
  ],
  exports: [
    IngestRepository,
    SyncCursorService,
    SyncRunService,
    UpcomingNearService,
    DeltaService,
    ReconcileService,
    DimensionsService,
    DerivedService,
  ],
})
export class SyncModule {}
