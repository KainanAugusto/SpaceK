import { Controller, Get, Param, Query, UseInterceptors } from "@nestjs/common";
import { ApiOperation, ApiTags } from "@nestjs/swagger";
import { ZodResponse } from "nestjs-zod";
import { CACHE_AGGREGATE, CACHE_DETAIL } from "../common/cache-control.interceptor";
import { EtagInterceptor } from "../common/etag.interceptor";
import { ZodQueryPipe } from "../common/zod-query.pipe";
import { PadDetailResponseDto, PadListResponseDto } from "./pads.dto";
import { PadsService } from "./pads.service";
import { listPadsQuerySchema } from "./pads.schemas";

@ApiTags("pads")
@Controller("pads")
export class PadsController {
  constructor(private readonly padsService: PadsService) {}

  @Get()
  @UseInterceptors(CACHE_AGGREGATE, EtagInterceptor)
  @ApiOperation({ summary: "Launch pads with per-pad stats — the map's data source" })
  @ZodResponse({ status: 200, type: PadListResponseDto })
  list(@Query(new ZodQueryPipe(listPadsQuerySchema)) query: ReturnType<typeof listPadsQuerySchema.parse>) {
    return this.padsService.list(query);
  }

  @Get(":slug")
  @UseInterceptors(CACHE_DETAIL, EtagInterceptor)
  @ApiOperation({ summary: "Pad detail by slug" })
  @ZodResponse({ status: 200, type: PadDetailResponseDto })
  detail(@Param("slug") slug: string) {
    return this.padsService.detail(slug);
  }
}
