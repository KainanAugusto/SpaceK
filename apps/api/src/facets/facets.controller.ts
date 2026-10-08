import { Controller, Get, UseInterceptors } from "@nestjs/common";
import { ApiOperation, ApiTags } from "@nestjs/swagger";
import { ZodResponse } from "nestjs-zod";
import { CACHE_FACETS } from "../common/cache-control.interceptor";
import { EtagInterceptor } from "../common/etag.interceptor";
import { FacetsResponseDto } from "./facets.dto";
import { FacetsService } from "./facets.service";

@ApiTags("facets")
@Controller("facets")
export class FacetsController {
  constructor(private readonly facetsService: FacetsService) {}

  @Get()
  @UseInterceptors(CACHE_FACETS, EtagInterceptor)
  @ApiOperation({ summary: "Everything the filter bar needs, in one call" })
  @ZodResponse({ status: 200, type: FacetsResponseDto })
  get() {
    return this.facetsService.get();
  }
}
