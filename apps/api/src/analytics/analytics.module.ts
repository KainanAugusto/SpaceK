import { Module } from "@nestjs/common";
import { CommonModule } from "../common/common.module";
import { ProvidersModule } from "../providers/providers.module";
import { AnalyticsController } from "./analytics.controller";
import { AnalyticsRepository } from "./analytics.repository";
import { AnalyticsService } from "./analytics.service";

@Module({
  imports: [CommonModule, ProvidersModule],
  controllers: [AnalyticsController],
  providers: [AnalyticsService, AnalyticsRepository],
  exports: [AnalyticsRepository, AnalyticsService],
})
export class AnalyticsModule {}
