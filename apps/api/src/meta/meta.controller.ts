import { Controller, Get, Header } from "@nestjs/common";
import { ApiOperation, ApiTags } from "@nestjs/swagger";
import { ZodResponse } from "nestjs-zod";
import { MetaSyncResponseDto } from "./meta.dto";
import { MetaService, type MetaSyncReport } from "./meta.service";

@ApiTags("meta")
@Controller("meta")
export class MetaController {
  constructor(private readonly metaService: MetaService) {}

  @Get("sync")
  @Header("Cache-Control", "no-store")
  @ApiOperation({
    summary: "Data freshness, request budget and corpus coverage",
    description:
      "Exposes the rolling 15-requests/hour budget in real time, backed by the persisted " +
      "request ledger. Answers honestly over an empty database.",
  })
  @ZodResponse({ status: 200, type: MetaSyncResponseDto })
  getSync(): Promise<MetaSyncReport> {
    return this.metaService.getSyncReport();
  }
}
