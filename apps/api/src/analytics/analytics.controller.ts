import { Controller, Get, Query, UseInterceptors } from "@nestjs/common";
import { ApiOperation, ApiTags } from "@nestjs/swagger";
import { ZodResponse } from "nestjs-zod";
import { CACHE_AGGREGATE } from "../common/cache-control.interceptor";
import { EtagInterceptor } from "../common/etag.interceptor";
import { ZodQueryPipe } from "../common/zod-query.pipe";
import {
  AnalyticsOrbitsResponseDto,
  AnalyticsProvidersResponseDto,
  AnalyticsYearsResponseDto,
} from "./analytics.dto";
import { AnalyticsService } from "./analytics.service";
import { analyticsFiltersSchema, analyticsProvidersQuerySchema } from "./analytics.schemas";

@ApiTags("analytics")
@Controller("analytics")
export class AnalyticsController {
  constructor(private readonly analyticsService: AnalyticsService) {}

  @Get("years")
  @UseInterceptors(CACHE_AGGREGATE, EtagInterceptor)
  @ApiOperation({ summary: "Launches per calendar year, with BR-12 partial-year projection" })
  @ZodResponse({ status: 200, type: AnalyticsYearsResponseDto })
  years(@Query(new ZodQueryPipe(analyticsFiltersSchema)) query: ReturnType<typeof analyticsFiltersSchema.parse>) {
    return this.analyticsService.years(query);
  }

  @Get("orbits")
  @UseInterceptors(CACHE_AGGREGATE, EtagInterceptor)
  @ApiOperation({ summary: "Orbit distribution — the unknown slice is always shown, never dropped (BR-11)" })
  @ZodResponse({ status: 200, type: AnalyticsOrbitsResponseDto })
  orbits(@Query(new ZodQueryPipe(analyticsFiltersSchema)) query: ReturnType<typeof analyticsFiltersSchema.parse>) {
    return this.analyticsService.orbits(query);
  }

  @Get("providers")
  @UseInterceptors(CACHE_AGGREGATE, EtagInterceptor)
  @ApiOperation({ summary: "Provider ranking within a filtered scope" })
  @ZodResponse({ status: 200, type: AnalyticsProvidersResponseDto })
  providers(
    @Query(new ZodQueryPipe(analyticsProvidersQuerySchema)) query: ReturnType<typeof analyticsProvidersQuerySchema.parse>,
  ) {
    return this.analyticsService.providers(query);
  }
}
