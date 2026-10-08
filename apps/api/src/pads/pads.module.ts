import { Module } from "@nestjs/common";
import { CommonModule } from "../common/common.module";
import { LaunchesModule } from "../launches/launches.module";
import { PadsController } from "./pads.controller";
import { PadsRepository } from "./pads.repository";
import { PadsService } from "./pads.service";

@Module({
  imports: [CommonModule, LaunchesModule],
  controllers: [PadsController],
  providers: [PadsService, PadsRepository],
})
export class PadsModule {}
