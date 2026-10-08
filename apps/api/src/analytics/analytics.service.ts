import { Injectable } from "@nestjs/common";
import { round1 } from "../common/math.util";
import { toOrbitRef } from "../common/entity-refs.mapper";
import { FULL_HISTORY_WINDOW_LABEL, buildResponseMeta } from "../common/response-meta.util";
import type { OrbitRef, ProviderRanking, ResponseMeta } from "../common/api-types";
import { PROVIDER_RANKING_WINDOW_YEARS } from "../intelligence/constants";
import { PrismaService } from "../prisma/prisma.service";
import { ProviderStatsRepository } from "../providers/provider-stats.repository";
import { toProviderRanking } from "../providers/providers.mapper";
import { AnalyticsRepository } from "./analytics.repository";
import { computePartialPeriod, computeProjectedTotal } from "./rules/partial-period";
import type { AnalyticsFilters, AnalyticsProvidersQuery } from "./analytics.schemas";

export interface YearBreakdown {
  year: number;
  total: number;
  successCount: number;
  failureCount: number;
  partialFailureCount: number;
  pendingCount: number;
  successRate: number | null;
  isPartialYear: boolean;
  projectedTotal: number | null;
  providerCount: number;
}

export interface AnalyticsScope {
  launchCount: number;
  filters: Record<string, unknown>;
}

@Injectable()
export class AnalyticsService {
  constructor(
    private readonly repository: AnalyticsRepository,
    private readonly providerStatsRepository: ProviderStatsRepository,
    private readonly prisma: PrismaService,
  ) {}

  async years(
    filters: AnalyticsFilters,
    now: Date = new Date(),
  ): Promise<{ years: YearBreakdown[]; scope: AnalyticsScope; meta: ResponseMeta }> {
    const [rows, launchCount, meta] = await Promise.all([
      this.repository.yearlyBreakdown(filters, now),
      this.repository.scopeLaunchCount(filters),
      buildResponseMeta(this.prisma, FULL_HISTORY_WINDOW_LABEL, now),
    ]);

    const years: YearBreakdown[] = rows.map((row) => {
      const total = Number(row.total);
      const successCount = Number(row.success_count);
      const failureCount = Number(row.failure_count);
      const partialFailureCount = Number(row.partial_failure_count);
      const pendingCount = Number(row.pending_count);
      const decided = successCount + failureCount + partialFailureCount;

      const { isPartialYear, elapsed } = computePartialPeriod(row.year, now);

      return {
        year: row.year,
        total,
        successCount,
        failureCount,
        partialFailureCount,
        pendingCount,
        successRate: decided > 0 ? round1((successCount / decided) * 100) : null,
        isPartialYear,
        projectedTotal: isPartialYear ? computeProjectedTotal(total, elapsed) : null,
        providerCount: Number(row.provider_count),
      };
    });

    return { years, scope: { launchCount, filters: this.serializeFilters(filters) }, meta };
  }

  async orbits(filters: AnalyticsFilters, now: Date = new Date()) {
    const [{ orbits, knownCount, unknownCount }, launchCount, meta] = await Promise.all([
      this.repository.orbitBreakdown(filters),
      this.repository.scopeLaunchCount(filters),
      buildResponseMeta(this.prisma, FULL_HISTORY_WINDOW_LABEL, now),
    ]);

    const total = knownCount + unknownCount;
    const orbitEntities = await this.repository.orbitsByIds(orbits.map((o) => o.orbit_id));
    const orbitById = new Map(orbitEntities.map((o) => [o.id, o]));

    const items: { orbit: OrbitRef; launchCount: number; sharePct: number }[] = [];
    for (const row of orbits) {
      const orbit = orbitById.get(row.orbit_id);
      if (!orbit) continue; // defensivo — FK garante
      const count = Number(row.launch_count);
      items.push({ orbit: toOrbitRef(orbit), launchCount: count, sharePct: total > 0 ? round1((count / total) * 100) : 0 });
    }

    return {
      orbits: items,
      knownCount,
      unknownCount,
      total,
      scope: { launchCount, filters: this.serializeFilters(filters) },
      meta,
    };
  }

  async providers(query: AnalyticsProvidersQuery, now: Date = new Date()) {
    const { limit, ...filters } = query;
    const rankingWindowStart = new Date(now);
    rankingWindowStart.setUTCFullYear(rankingWindowStart.getUTCFullYear() - PROVIDER_RANKING_WINDOW_YEARS);

    const [providerIds, launchCount, globalSuccessCredit, meta] = await Promise.all([
      this.repository.providerIdsInScope(filters),
      this.repository.scopeLaunchCount(filters),
      this.providerStatsRepository.globalSuccessCredit(rankingWindowStart, now),
      buildResponseMeta(this.prisma, FULL_HISTORY_WINDOW_LABEL, now),
    ]);

    const rows = await this.prisma.providerStats.findMany({
      where: { providerId: { in: providerIds } },
      include: { provider: true },
      orderBy: { trailing365: "desc" },
      take: limit,
    });

    const providers: ProviderRanking[] = rows.map((r) => toProviderRanking(r.provider, r));

    return {
      providers,
      globalSuccessRate: round1(globalSuccessCredit * 100),
      scope: { launchCount, filters: this.serializeFilters(filters) },
      meta,
    };
  }

  private serializeFilters(filters: AnalyticsFilters): Record<string, unknown> {
    return Object.fromEntries(Object.entries(filters).filter(([, v]) => v !== undefined));
  }
}
