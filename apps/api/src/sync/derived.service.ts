import { Injectable, Logger } from "@nestjs/common";
import { PROVIDER_RANKING_WINDOW_YEARS, RELIABILITY_PRIOR_WEIGHT } from "../intelligence/constants";
import { computeActivityState, computeCadence } from "../providers/rules/cadence";
import { computeMomentum } from "../providers/rules/momentum";
import { computeReliability, computeSuccessRateRaw } from "../providers/rules/reliability";
import { ProviderStatsRepository } from "../providers/provider-stats.repository";
import { SyncRunService } from "./sync-run.service";

const LANE = "derived" as const;

export interface DerivedRunResult {
  providersUpdated: number;
  providersRemoved: number;
  globalSuccessCredit: number;
}

/**
 * Recomputa `provider_stats` por INTEIRO — nunca incremental, porque `C`
 * (BR-03) depende de todos os operadores. Roda depois de qualquer lane que
 * gravou linha (docs/05). Ordem de derivação de BR-13, ao pé da letra:
 * 1) C por query direta   2) agregados por operador   3) fórmulas.
 */
@Injectable()
export class DerivedService {
  private readonly logger = new Logger(DerivedService.name);

  constructor(
    private readonly repository: ProviderStatsRepository,
    private readonly syncRunService: SyncRunService,
  ) {}

  async run(now: Date = new Date()): Promise<DerivedRunResult> {
    const run = await this.syncRunService.acquire(LANE);
    const windowStart = new Date(now);
    windowStart.setUTCFullYear(windowStart.getUTCFullYear() - PROVIDER_RANKING_WINDOW_YEARS);

    try {
      // Passo 1 — C por query direta, ANTES de qualquer escrita em provider_stats.
      const globalSuccessCredit = await this.repository.globalSuccessCredit(windowStart, now);

      // Passo 2 — agregados por operador, mesma janela.
      const rows = await this.repository.aggregateByProvider(windowStart, now);

      // Passo 3 — fórmulas puras, uma por operador.
      for (const row of rows) {
        const activityState = computeActivityState(row.lastLaunchNet, now);
        const reliabilityResult = computeReliability(
          { successCredit: row.successCredit, concluded: row.decidedTotal },
          globalSuccessCredit,
        );

        await this.repository.upsertStats(row.providerId, {
          decidedTotal: row.decidedTotal,
          successCount: row.successCount,
          failureCount: row.failureCount,
          partialFailureCount: row.partialFailureCount,
          pendingCount: row.pendingCount,
          attemptedTotal: row.attemptedTotal,
          successCredit: row.successCredit,
          trailing365: row.trailing365,
          previous365: row.previous365,
          successRateRaw: computeSuccessRateRaw({
            successCredit: row.successCredit,
            concluded: row.decidedTotal,
          }),
          reliability: reliabilityResult.reliability,
          momentum: computeMomentum(row.trailing365, row.previous365),
          cadence: computeCadence(activityState, row.trailing365),
          activityState,
          peakYear: row.peakYear,
          peakYearCount: row.peakYearCount,
          firstLaunchNet: row.firstLaunchNet,
          lastLaunchNet: row.lastLaunchNet,
          reliabilityC: globalSuccessCredit,
          reliabilityM: RELIABILITY_PRIOR_WEIGHT, // espelhado aqui só para auditoria persistida — BR-03
          windowStart,
          computedAt: now,
        });
      }

      const providersRemoved = await this.repository.deleteStatsNotIn(rows.map((r) => r.providerId));

      await this.syncRunService.finish(run.id, {
        status: "success",
        requestCount: 0, // BR-13: derived custa zero requests — é agregação local
        pagesFetched: 0,
        rowsUpserted: rows.length,
        rowsFailed: 0,
      });

      this.logger.log(
        JSON.stringify({
          event: "derived_completed",
          providersUpdated: rows.length,
          providersRemoved,
          globalSuccessCredit,
        }),
      );

      return { providersUpdated: rows.length, providersRemoved, globalSuccessCredit };
    } catch (error) {
      await this.syncRunService.finish(run.id, {
        status: "failed",
        requestCount: 0,
        pagesFetched: 0,
        rowsUpserted: 0,
        rowsFailed: 0,
        error: error instanceof Error ? error.message : String(error),
      });
      throw error;
    }
  }
}
