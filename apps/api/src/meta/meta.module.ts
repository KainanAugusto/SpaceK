import { Module } from "@nestjs/common";
import { MetaController } from "./meta.controller";
import { MetaService } from "./meta.service";
import { SpaceDevsModule } from "../spacedevs/spacedevs.module";

@Module({
  imports: [SpaceDevsModule],
  controllers: [MetaController],
  providers: [MetaService],
  exports: [MetaService],
})
export class MetaModule {}
