import { Module } from "@nestjs/common";
import { AnalyticsModule } from "../analytics/analytics.module";
import { CommonModule } from "../common/common.module";
import { LaunchesModule } from "../launches/launches.module";
import { ProvidersModule } from "../providers/providers.module";
import { OverviewController } from "./overview.controller";
import { OverviewRepository } from "./overview.repository";
import { OverviewService } from "./overview.service";

@Module({
  imports: [CommonModule, LaunchesModule, ProvidersModule, AnalyticsModule],
  controllers: [OverviewController],
  providers: [OverviewService, OverviewRepository],
})
export class OverviewModule {}
