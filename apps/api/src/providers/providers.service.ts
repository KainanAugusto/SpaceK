import { Injectable } from "@nestjs/common";
import type { Provider } from "@prisma/client";
import { toLaunchSummary } from "../launches/launches.mapper";
import { toOrbitRef, toRocketRef } from "../common/entity-refs.mapper";
import {
  FULL_HISTORY_WINDOW_LABEL,
  PROVIDER_RANKING_WINDOW_LABEL,
  buildResponseMeta,
} from "../common/response-meta.util";
import type { OrbitRef, Paginated, ProviderRanking, ResponseMeta, RocketRef } from "../common/api-types";
import { ProblemException } from "../common/problem.exception";
import { PROVIDER_RANKING_WINDOW_YEARS } from "../intelligence/constants";
import { PrismaService } from "../prisma/prisma.service";
import { computeActivityState } from "./rules/cadence";
import { computeSuccessRateRaw } from "./rules/reliability";
import { ProviderStatsRepository, type ProviderAggregateRow } from "./provider-stats.repository";
import { toProviderRanking, toProviderRankingAllTime } from "./providers.mapper";
import { ProvidersRepository, type AllTimeRankedProvider } from "./providers.repository";
import type { ListProvidersQuery } from "./providers.schemas";

function toAllTimeRow(row: ProviderAggregateRow, now: Date): AllTimeRankedProvider["row"] {
  return {
    decidedTotal: row.decidedTotal,
    successCount: row.successCount,
    failureCount: row.failureCount,
    partialFailureCount: row.partialFailureCount,
    pendingCount: row.pendingCount,
    successCredit: row.successCredit,
    successRateRaw: computeSuccessRateRaw({ successCredit: row.successCredit, concluded: row.decidedTotal }),
    trailing365: row.trailing365,
    previous365: row.previous365,
    activityState: computeActivityState(row.lastLaunchNet, now),
    peakYear: row.peakYear,
    peakYearCount: row.peakYearCount,
    firstLaunchNet: row.firstLaunchNet,
    lastLaunchNet: row.lastLaunchNet,
  };
}

export interface ProviderListResponse extends Paginated<ProviderRanking> {
  globalSuccessRate: number;
  meta: ResponseMeta;
}

export interface ProviderDetailResponse {
  provider: ProviderRanking["provider"] & {
    foundingYear: number | null;
    parentName: string | null;
    logoUrl: string | null;
    wikiUrl: string | null;
    description: string | null;
  };
  stats: ProviderRanking;
  audit: { reliabilityC: number; reliabilityM: number; windowStart: string; computedAt: string };
  rockets: (RocketRef & { launchCount: number })[];
  orbits: (OrbitRef & { launchCount: number })[];
  launchesPerYear: { year: number; total: number; successCount: number; failureCount: number; partialFailureCount: number }[];
  recentLaunches: ReturnType<typeof toLaunchSummary>[];
  upcomingLaunches: ReturnType<typeof toLaunchSummary>[];
  meta: ResponseMeta;
}

@Injectable()
export class ProvidersService {
  constructor(
    private readonly repository: ProvidersRepository,
    private readonly statsRepository: ProviderStatsRepository,
    private readonly prisma: PrismaService,
  ) {}

  async list(query: ListProvidersQuery, now: Date = new Date()): Promise<ProviderListResponse> {
    if (query.window === "all" && query.sort === "reliability") {
      // Leaderboard all-time por reliability é proibido por construção — BR-07.
      throw ProblemException.conflictingFilters(
        "`sort=reliability` is not available with `window=all` — see BR-07.",
      );
    }

    const rankingWindowStart = this.rankingWindowStart(now);

    if (query.window === "all") {
      const aggregateRows = await this.statsRepository.aggregateByProvider(ProvidersRepository.EPOCH, now);
      const rows = aggregateRows.map((r) => toAllTimeRow(r, now));
      const { items, total } = await this.repository.listAllTime(
        query,
        rows,
        aggregateRows.map((r) => r.providerId),
      );
      const globalSuccessCredit = await this.statsRepository.globalSuccessCredit(ProvidersRepository.EPOCH, now);
      const meta = await buildResponseMeta(this.prisma, FULL_HISTORY_WINDOW_LABEL, now);

      return {
        items: items.map((x) => toProviderRankingAllTime(x.provider, x.row)),
        page: query.page,
        pageSize: query.pageSize,
        total,
        totalPages: total === 0 ? 0 : Math.ceil(total / query.pageSize),
        globalSuccessRate: Math.round(globalSuccessCredit * 1000) / 10,
        meta,
      };
    }

    const [{ items, total }, globalSuccessCredit, meta] = await Promise.all([
      this.repository.listRanked(query),
      this.statsRepository.globalSuccessCredit(rankingWindowStart, now),
      buildResponseMeta(this.prisma, PROVIDER_RANKING_WINDOW_LABEL, now),
    ]);

    return {
      items: items.map((x) => toProviderRanking(x.provider, x.stats)),
      page: query.page,
      pageSize: query.pageSize,
      total,
      totalPages: total === 0 ? 0 : Math.ceil(total / query.pageSize),
      globalSuccessRate: Math.round(globalSuccessCredit * 1000) / 10,
      meta,
    };
  }

  async detail(slug: string, now: Date = new Date()): Promise<ProviderDetailResponse> {
    const provider = await this.repository.findBySlug(slug);
    if (!provider) throw ProblemException.notFound("PROVIDER_NOT_FOUND", "Provider", slug);

    const rankingWindowStart = this.rankingWindowStart(now);

    const [statsRow, rockets, orbits, launchesPerYear, recentLaunches, upcomingLaunches, meta] = await Promise.all([
      this.repository.findStatsByProviderId(provider.id),
      this.repository.rocketsForProvider(provider.id),
      this.repository.orbitsForProvider(provider.id),
      this.repository.launchesPerYearForProvider(provider.id),
      this.repository.recentLaunchesForProvider(provider.id, now),
      this.repository.upcomingLaunchesForProvider(provider.id, now),
      buildResponseMeta(this.prisma, FULL_HISTORY_WINDOW_LABEL, now),
    ]);

    const { stats, audit } = statsRow
      ? {
          stats: toProviderRanking(provider, statsRow),
          audit: {
            reliabilityC: statsRow.reliabilityC,
            reliabilityM: statsRow.reliabilityM,
            windowStart: statsRow.windowStart.toISOString(),
            computedAt: statsRow.computedAt.toISOString(),
          },
        }
      : await this.fallbackAllTimeStats(provider, rankingWindowStart, now);

    return {
      provider: {
        ...stats.provider,
        foundingYear: provider.foundingYear,
        parentName: provider.parentName,
        logoUrl: provider.logoUrl,
        wikiUrl: provider.wikiUrl,
        description: provider.description,
      },
      stats,
      audit,
      rockets: rockets.map((r) => ({ ...toRocketRef(r.rocket), launchCount: r.launchCount })),
      orbits: orbits.map((o) => ({ ...toOrbitRef(o.orbit), launchCount: o.launchCount })),
      launchesPerYear: launchesPerYear.map((row) => ({
        year: row.year,
        total: Number(row.total),
        successCount: Number(row.success_count),
        failureCount: Number(row.failure_count),
        partialFailureCount: Number(row.partial_failure_count),
      })),
      recentLaunches: recentLaunches.map((l) => toLaunchSummary(l, now)),
      upcomingLaunches: upcomingLaunches.map((l) => toLaunchSummary(l, now)),
      meta,
    };
  }

  /**
   * Operador sem linha em `provider_stats` (nenhuma atividade dentro da
   * janela de 10 anos de BR-07) ainda tem ficha — BR-07 permite contagem
   * all-time por id. Reliability/momentum/cadence saem `null` por
   * construção, nunca recalculados sobre uma população que BR-07 não cobre.
   */
  private async fallbackAllTimeStats(provider: Provider, rankingWindowStart: Date, now: Date) {
    const rows = await this.statsRepository.aggregateByProvider(ProvidersRepository.EPOCH, now);
    const row = rows.find((r) => r.providerId === provider.id);

    const stats = toProviderRankingAllTime(
      provider,
      row
        ? toAllTimeRow(row, now)
        : {
            decidedTotal: 0,
            successCount: 0,
            failureCount: 0,
            partialFailureCount: 0,
            pendingCount: 0,
            successCredit: 0,
            successRateRaw: null,
            trailing365: 0,
            previous365: 0,
            activityState: "historical",
            peakYear: null,
            peakYearCount: null,
            firstLaunchNet: null,
            lastLaunchNet: null,
          },
    );

    return {
      stats,
      audit: {
        reliabilityC: 0,
        reliabilityM: 0,
        windowStart: rankingWindowStart.toISOString(),
        computedAt: now.toISOString(),
      },
    };
  }

  private rankingWindowStart(now: Date): Date {
    const start = new Date(now);
    start.setUTCFullYear(start.getUTCFullYear() - PROVIDER_RANKING_WINDOW_YEARS);
    return start;
  }
}
