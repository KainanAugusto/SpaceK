import type { ActivityState, Provider, ProviderStats } from "@prisma/client";
import type { ProviderRanking } from "../common/api-types";
import { toProviderRef } from "../common/entity-refs.mapper";

/**
 * `provider_stats` já traz o resultado de BR-03 a BR-06 — este mapper só
 * traduz para o contrato da API. Nunca recalcula nada aqui (a fórmula vive
 * em `sync/derived.service.ts` e `providers/rules/*`).
 */
export function toProviderRanking(provider: Provider, stats: ProviderStats): ProviderRanking {
  return {
    provider: toProviderRef(provider),
    decidedTotal: stats.decidedTotal,
    successCount: stats.successCount,
    failureCount: stats.failureCount,
    partialFailureCount: stats.partialFailureCount,
    pendingCount: stats.pendingCount,
    successCredit: stats.successCredit,
    successRateRaw: stats.successRateRaw,
    reliability: stats.reliability,
    reliabilityBasis: stats.reliability !== null ? "smoothed" : "insufficient_data",
    launchesTrailing365: stats.trailing365,
    launchesPrevious365: stats.previous365,
    momentum: stats.momentum,
    cadence: stats.cadence,
    activityState: stats.activityState as ActivityState,
    peakYear: stats.peakYear,
    peakYearCount: stats.peakYearCount,
    firstLaunch: stats.firstLaunchNet?.toISOString() ?? null,
    lastLaunch: stats.lastLaunchNet?.toISOString() ?? null,
    llConsecutiveSuccesses: provider.llConsecutiveSuccesses,
  };
}

/**
 * `window=all` — ficha histórica, nunca ranking de qualidade (BR-07).
 * Reliability/momentum/cadence saem sempre `null`/`insufficient_data`: não
 * existe leaderboard all-time, então este recorte nem tenta computar as
 * métricas que BR-07 proíbe de comparar fora da janela de 10 anos.
 */
export function toProviderRankingAllTime(
  provider: Provider,
  row: {
    decidedTotal: number;
    successCount: number;
    failureCount: number;
    partialFailureCount: number;
    pendingCount: number;
    successCredit: number;
    successRateRaw: number | null;
    trailing365: number;
    previous365: number;
    activityState: ActivityState;
    peakYear: number | null;
    peakYearCount: number | null;
    firstLaunchNet: Date | null;
    lastLaunchNet: Date | null;
  },
): ProviderRanking {
  return {
    provider: toProviderRef(provider),
    decidedTotal: row.decidedTotal,
    successCount: row.successCount,
    failureCount: row.failureCount,
    partialFailureCount: row.partialFailureCount,
    pendingCount: row.pendingCount,
    successCredit: row.successCredit,
    successRateRaw: row.successRateRaw,
    reliability: null,
    reliabilityBasis: "insufficient_data",
    launchesTrailing365: row.trailing365,
    launchesPrevious365: row.previous365,
    momentum: null,
    cadence: null,
    activityState: row.activityState,
    peakYear: row.peakYear,
    peakYearCount: row.peakYearCount,
    firstLaunch: row.firstLaunchNet?.toISOString() ?? null,
    lastLaunch: row.lastLaunchNet?.toISOString() ?? null,
    llConsecutiveSuccesses: provider.llConsecutiveSuccesses,
  };
}
