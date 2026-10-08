import { Module } from "@nestjs/common";
import { CommonModule } from "../common/common.module";
import { LaunchesModule } from "../launches/launches.module";
import { ProviderStatsRepository } from "./provider-stats.repository";
import { ProvidersController } from "./providers.controller";
import { ProvidersRepository } from "./providers.repository";
import { ProvidersService } from "./providers.service";

@Module({
  imports: [CommonModule, LaunchesModule],
  controllers: [ProvidersController],
  providers: [ProvidersService, ProvidersRepository, ProviderStatsRepository],
  exports: [ProvidersService, ProviderStatsRepository, ProvidersRepository],
})
export class ProvidersModule {}
