import { Module } from "@nestjs/common";
import { CommonModule } from "../common/common.module";
import { FacetsController } from "./facets.controller";
import { FacetsService } from "./facets.service";

@Module({
  imports: [CommonModule],
  controllers: [FacetsController],
  providers: [FacetsService],
})
export class FacetsModule {}
