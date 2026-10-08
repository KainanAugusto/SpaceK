import { Controller, Get, Param, Query, UseInterceptors } from "@nestjs/common";
import { ApiOperation, ApiTags } from "@nestjs/swagger";
import { ZodResponse } from "nestjs-zod";
import { CACHE_DETAIL, CACHE_HOT, CACHE_LIST } from "../common/cache-control.interceptor";
import { EtagInterceptor } from "../common/etag.interceptor";
import { ZodQueryPipe } from "../common/zod-query.pipe";
import {
  LaunchDetailResponseDto,
  ListLaunchesResponseDto,
  NextLaunchResponseDto,
  TimelineResponseDto,
} from "./launches.dto";
import { LaunchesService } from "./launches.service";
import { listLaunchesQuerySchema, timelineQuerySchema } from "./launches.schemas";

@ApiTags("launches")
@Controller("launches")
export class LaunchesController {
  constructor(private readonly launchesService: LaunchesService) {}

  @Get()
  @UseInterceptors(CACHE_LIST, EtagInterceptor)
  @ApiOperation({ summary: "Filtered, paginated launch list" })
  @ZodResponse({ status: 200, type: ListLaunchesResponseDto })
  list(@Query(new ZodQueryPipe(listLaunchesQuerySchema)) query: ReturnType<typeof listLaunchesQuerySchema.parse>) {
    return this.launchesService.list(query);
  }

  @Get("next")
  @UseInterceptors(CACHE_HOT, EtagInterceptor)
  @ApiOperation({
    summary: "The hero launch (BR-09)",
    description: "Never 404s — no upcoming launch is a legitimate product state, not an error.",
  })
  @ZodResponse({ status: 200, type: NextLaunchResponseDto })
  next() {
    return this.launchesService.next();
  }

  @Get("timeline")
  @UseInterceptors(CACHE_LIST, EtagInterceptor)
  @ApiOperation({ summary: "Rolling This Week in Space window (BR-08)" })
  @ZodResponse({ status: 200, type: TimelineResponseDto })
  timeline(@Query(new ZodQueryPipe(timelineQuerySchema)) query: ReturnType<typeof timelineQuerySchema.parse>) {
    return this.launchesService.timeline(query);
  }

  @Get(":slug")
  @UseInterceptors(CACHE_DETAIL, EtagInterceptor)
  @ApiOperation({ summary: "Launch detail by slug" })
  @ZodResponse({ status: 200, type: LaunchDetailResponseDto })
  detail(@Param("slug") slug: string) {
    return this.launchesService.detail(slug);
  }
}
