import { Injectable } from "@nestjs/common";
import { round1 } from "../common/math.util";
import { FULL_HISTORY_WINDOW_LABEL, buildResponseMeta } from "../common/response-meta.util";
import type { LaunchDetail, LaunchSummary, ProviderRanking, ResponseMeta } from "../common/api-types";
import { THIS_WEEK_LOOKAHEAD_DAYS, THIS_WEEK_LOOKBACK_DAYS } from "../intelligence/constants";
import { AnalyticsService } from "../analytics/analytics.service";
import type { HeroStep } from "../launches/rules/hero";
import { LaunchesService } from "../launches/launches.service";
import { PrismaService } from "../prisma/prisma.service";
import { ProvidersService } from "../providers/providers.service";
import { OverviewRepository } from "./overview.repository";

const OVERVIEW_YEARS_COUNT = 20;
const OVERVIEW_TOP_PROVIDERS_COUNT = 10;

export interface OverviewResponse {
  nextLaunch: LaunchDetail | null;
  heroStep: HeroStep | null;
  isFallbackToPast: boolean;
  trailing12Months: {
    total: number;
    successCount: number;
    failureCount: number;
    partialFailureCount: number;
    successRate: number | null;
  };
  years: Array<{
    year: number;
    total: number;
    successCount: number;
    failureCount: number;
    partialFailureCount: number;
    isPartialYear: boolean;
  }>;
  topProviders: ProviderRanking[];
  thisWeek: LaunchSummary[];
  mapSummary: { padCount: number; countryCount: number };
  meta: ResponseMeta;
}

/**
 * A home tem seis blocos; seis round-trips deixariam o LCP preso no mais
 * lento. Este service compõe seis chamadas — nunca reimplementa a regra de
 * outro módulo (BR-09, BR-12, BR-03 continuam vivendo só em launches/
 * analytics/providers).
 */
@Injectable()
export class OverviewService {
  constructor(
    private readonly repository: OverviewRepository,
    private readonly launchesService: LaunchesService,
    private readonly providersService: ProvidersService,
    private readonly analyticsService: AnalyticsService,
    private readonly prisma: PrismaService,
  ) {}

  async get(now: Date = new Date()): Promise<OverviewResponse> {
    const [nextResult, trailing12, yearsResult, topProvidersResult, thisWeekResult, mapSummary, meta] =
      await Promise.all([
        this.launchesService.next(now),
        this.repository.trailing12Months(now),
        this.analyticsService.years({}, now),
        this.providersService.list(
          { sort: "activity", minDecided: 1, window: "10y", page: 1, pageSize: OVERVIEW_TOP_PROVIDERS_COUNT },
          now,
        ),
        this.launchesService.timeline(
          { lookbackDays: THIS_WEEK_LOOKBACK_DAYS, lookaheadDays: THIS_WEEK_LOOKAHEAD_DAYS },
          now,
        ),
        this.repository.mapSummary(),
        buildResponseMeta(this.prisma, FULL_HISTORY_WINDOW_LABEL, now),
      ]);

    const decided12 = trailing12.successCount + trailing12.failureCount + trailing12.partialFailureCount;

    return {
      nextLaunch: nextResult.next,
      heroStep: nextResult.heroStep,
      isFallbackToPast: nextResult.isFallbackToPast,
      trailing12Months: {
        total: trailing12.total,
        successCount: trailing12.successCount,
        failureCount: trailing12.failureCount,
        partialFailureCount: trailing12.partialFailureCount,
        successRate: decided12 > 0 ? round1((trailing12.successCount / decided12) * 100) : null,
      },
      years: yearsResult.years
        // `analytics.years()` devolve todo ano com linha em `launches`, incluindo
        // manifesto futuro esparso (a LL2 tem lançamento agendado até 2039) — sem
        // este corte, `.slice(-N)` pegaria a cauda dos anos futuros em vez dos N
        // anos passados/corrente que "últimos 20 anos" promete (docs/04-api.md).
        .filter((y) => y.year <= now.getUTCFullYear())
        .slice(-OVERVIEW_YEARS_COUNT)
        .map((y) => ({
          year: y.year,
          total: y.total,
          successCount: y.successCount,
          failureCount: y.failureCount,
          partialFailureCount: y.partialFailureCount,
          isPartialYear: y.isPartialYear,
        })),
      topProviders: topProvidersResult.items,
      thisWeek: thisWeekResult.items,
      mapSummary,
      meta,
    };
  }
}
