import { Module } from "@nestjs/common";
import { HealthController } from "./common/health.controller";
import { ConfigModule } from "@nestjs/config";
import { ScheduleModule } from "@nestjs/schedule";
import { AnalyticsModule } from "./analytics/analytics.module";
import { LaunchesModule } from "./launches/launches.module";
import { FacetsModule } from "./facets/facets.module";
import { MetaModule } from "./meta/meta.module";
import { OverviewModule } from "./overview/overview.module";
import { PadsModule } from "./pads/pads.module";
import { ProvidersModule } from "./providers/providers.module";
import { SyncModule } from "./sync/sync.module";
import { PrismaModule } from "./prisma/prisma.module";
import { SpaceDevsModule } from "./spacedevs/spacedevs.module";

@Module({
  controllers: [HealthController],
  imports: [
    ConfigModule.forRoot({ isGlobal: true }),
    // Instância única: o ledger é por banco e o limite da LL2 é por IP.
    // SYNC_ENABLED=false numa segunda réplica. Ver ADR 0002.
    ScheduleModule.forRoot(),
    PrismaModule,
    SpaceDevsModule,
    LaunchesModule,
    PadsModule,
    ProvidersModule,
    AnalyticsModule,
    OverviewModule,
    FacetsModule,
    SyncModule,
    MetaModule,
  ],
})
export class AppModule {}
