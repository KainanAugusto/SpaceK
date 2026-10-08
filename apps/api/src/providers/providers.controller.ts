import { Controller, Get, Param, Query, UseInterceptors } from "@nestjs/common";
import { ApiOperation, ApiTags } from "@nestjs/swagger";
import { ZodResponse } from "nestjs-zod";
import { CACHE_AGGREGATE } from "../common/cache-control.interceptor";
import { EtagInterceptor } from "../common/etag.interceptor";
import { ZodQueryPipe } from "../common/zod-query.pipe";
import { ProviderDetailResponseDto, ProviderListResponseDto } from "./providers.dto";
import { ProvidersService } from "./providers.service";
import { listProvidersQuerySchema } from "./providers.schemas";

@ApiTags("providers")
@Controller("providers")
export class ProvidersController {
  constructor(private readonly providersService: ProvidersService) {}

  @Get()
  @UseInterceptors(CACHE_AGGREGATE, EtagInterceptor)
  @ApiOperation({ summary: "Provider ranking — reliability, activity, cadence, momentum (BR-03 to BR-07)" })
  @ZodResponse({ status: 200, type: ProviderListResponseDto })
  list(@Query(new ZodQueryPipe(listProvidersQuerySchema)) query: ReturnType<typeof listProvidersQuerySchema.parse>) {
    return this.providersService.list(query);
  }

  @Get(":slug")
  @UseInterceptors(CACHE_AGGREGATE, EtagInterceptor)
  @ApiOperation({ summary: "Provider detail — full audit trail for the reliability score" })
  @ZodResponse({ status: 200, type: ProviderDetailResponseDto })
  detail(@Param("slug") slug: string) {
    return this.providersService.detail(slug);
  }
}
