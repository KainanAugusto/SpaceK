import { Controller, Get, UseInterceptors } from "@nestjs/common";
import { ApiOperation, ApiTags } from "@nestjs/swagger";
import { ZodResponse } from "nestjs-zod";
import { CACHE_HOT } from "../common/cache-control.interceptor";
import { EtagInterceptor } from "../common/etag.interceptor";
import { OverviewResponseDto } from "./overview.dto";
import { OverviewService } from "./overview.service";

@ApiTags("overview")
@Controller("overview")
export class OverviewController {
  constructor(private readonly overviewService: OverviewService) {}

  @Get()
  @UseInterceptors(CACHE_HOT, EtagInterceptor)
  @ApiOperation({ summary: "The six home blocks in one round-trip" })
  @ZodResponse({ status: 200, type: OverviewResponseDto })
  get() {
    return this.overviewService.get();
  }
}
