import { Module } from "@nestjs/common";
import { CommonModule } from "../common/common.module";
import { LaunchesController } from "./launches.controller";
import { LaunchesRepository } from "./launches.repository";
import { LaunchesService } from "./launches.service";

@Module({
  imports: [CommonModule],
  controllers: [LaunchesController],
  providers: [LaunchesService, LaunchesRepository],
  exports: [LaunchesService, LaunchesRepository],
})
export class LaunchesModule {}
