import { Injectable } from "@nestjs/common";
import { PrismaService } from "../prisma/prisma.service";

export interface ProviderAggregateRow {
  providerId: number;
  attemptedTotal: number;
  decidedTotal: number;
  successCount: number;
  failureCount: number;
  partialFailureCount: number;
  successCredit: number;
  trailing365: number;
  previous365: number;
  pendingCount: number;
  firstLaunchNet: Date | null;
  lastLaunchNet: Date | null;
  peakYear: number | null;
  peakYearCount: number | null;
}

/**
 * Uma consulta por seção, não uma por operador — Postgres agrega isto em
 * dezenas de milissegundos sobre 8 mil linhas (ADR 0010). `$queryRaw` porque
 * "ano de pico por operador" é `ROW_NUMBER() OVER PARTITION`, que o Prisma
 * não expressa.
 *
 * `firstLaunchNet`/`lastLaunchNet`/`peakYear` são ALL-TIME — BR-06 precisa do
 * histórico completo para classificar `dormant`/`historical` corretamente.
 * As contagens (`attemptedTotal`, `trailing365`...) são da janela de BR-07
 * (recebida como parâmetro), porque alimentam ranking.
 */
@Injectable()
export class ProviderStatsRepository {
  constructor(private readonly prisma: PrismaService) {}

  async aggregateByProvider(rankingWindowStart: Date, now: Date): Promise<ProviderAggregateRow[]> {
    const rows = await this.prisma.$queryRaw<
      {
        provider_id: number;
        attempted_total: bigint;
        decided_total: bigint;
        success_count: bigint;
        failure_count: bigint;
        partial_failure_count: bigint;
        success_credit: number;
        trailing_365: bigint;
        previous_365: bigint;
        pending_count: bigint;
        first_launch_net: Date | null;
        last_launch_net: Date | null;
        peak_year: number | null;
        peak_year_count: bigint | null;
      }[]
    >`
      WITH windowed AS (
        SELECT provider_id, status, net
        FROM launches
        WHERE provider_id IS NOT NULL
          AND net < ${now}
          AND net >= ${rankingWindowStart}
          AND status IN ('success', 'failure', 'in_flight', 'partial_failure')
      ),
      windowed_stats AS (
        SELECT
          provider_id,
          count(*) AS attempted_total,
          count(*) FILTER (WHERE status IN ('success','failure','partial_failure')) AS decided_total,
          count(*) FILTER (WHERE status = 'success') AS success_count,
          count(*) FILTER (WHERE status = 'failure') AS failure_count,
          count(*) FILTER (WHERE status = 'partial_failure') AS partial_failure_count,
          coalesce(sum(
            CASE status WHEN 'success' THEN 1 WHEN 'partial_failure' THEN 0.5 ELSE 0 END
          ) FILTER (WHERE status IN ('success','failure','partial_failure')), 0) AS success_credit,
          count(*) FILTER (WHERE net >= ${now}::timestamptz - interval '365 days') AS trailing_365,
          count(*) FILTER (
            WHERE net >= ${now}::timestamptz - interval '730 days'
              AND net <  ${now}::timestamptz - interval '365 days'
          ) AS previous_365
        FROM windowed
        GROUP BY provider_id
      ),
      pending AS (
        SELECT provider_id, count(*) AS pending_count
        FROM launches
        WHERE provider_id IS NOT NULL AND net >= ${now} AND status IN ('go','tbd','tbc','hold')
        GROUP BY provider_id
      ),
      all_time_attempted AS (
        SELECT provider_id, status, net
        FROM launches
        WHERE provider_id IS NOT NULL AND net < ${now}
          AND status IN ('success','failure','in_flight','partial_failure')
      ),
      all_time_range AS (
        SELECT provider_id, min(net) AS first_launch_net, max(net) AS last_launch_net
        FROM all_time_attempted
        GROUP BY provider_id
      ),
      by_year AS (
        SELECT provider_id, extract(year FROM net)::int AS year, count(*) AS launch_count
        FROM all_time_attempted
        GROUP BY provider_id, extract(year FROM net)
      ),
      peak_ranked AS (
        SELECT provider_id, year, launch_count,
               row_number() OVER (PARTITION BY provider_id ORDER BY launch_count DESC, year DESC) AS rn
        FROM by_year
      )
      SELECT
        p.id AS provider_id,
        coalesce(ws.attempted_total, 0)        AS attempted_total,
        coalesce(ws.decided_total, 0)          AS decided_total,
        coalesce(ws.success_count, 0)          AS success_count,
        coalesce(ws.failure_count, 0)          AS failure_count,
        coalesce(ws.partial_failure_count, 0)  AS partial_failure_count,
        coalesce(ws.success_credit, 0)         AS success_credit,
        coalesce(ws.trailing_365, 0)           AS trailing_365,
        coalesce(ws.previous_365, 0)           AS previous_365,
        coalesce(pd.pending_count, 0)          AS pending_count,
        atr.first_launch_net                   AS first_launch_net,
        atr.last_launch_net                    AS last_launch_net,
        pk.year                                AS peak_year,
        pk.launch_count                        AS peak_year_count
      FROM providers p
      LEFT JOIN windowed_stats ws  ON ws.provider_id  = p.id
      LEFT JOIN pending pd         ON pd.provider_id  = p.id
      LEFT JOIN all_time_range atr ON atr.provider_id = p.id
      LEFT JOIN peak_ranked pk     ON pk.provider_id  = p.id AND pk.rn = 1
      -- BR-07: só entra quem tem atividade DENTRO da janela de 10 anos.
      -- all_time_range NUNCA participa deste filtro -- um operador cuja
      -- unica atividade e de 15 anos atras nao pode entrar pela lateral
      -- via historico all-time, ou o corte de BR-07 vira decoracao.
      WHERE ws.attempted_total IS NOT NULL
         OR pd.pending_count IS NOT NULL
    `;

    return rows.map((r) => ({
      providerId: r.provider_id,
      attemptedTotal: Number(r.attempted_total),
      decidedTotal: Number(r.decided_total),
      successCount: Number(r.success_count),
      failureCount: Number(r.failure_count),
      partialFailureCount: Number(r.partial_failure_count),
      successCredit: Number(r.success_credit),
      trailing365: Number(r.trailing_365),
      previous365: Number(r.previous_365),
      pendingCount: Number(r.pending_count),
      firstLaunchNet: r.first_launch_net,
      lastLaunchNet: r.last_launch_net,
      peakYear: r.peak_year,
      peakYearCount: r.peak_year_count !== null ? Number(r.peak_year_count) : null,
    }));
  }

  /**
   * `C` de BR-03 — crédito médio de sucesso do corpus, MESMA janela e MESMO
   * predicado de `n` (BR-07), por query direta. Nunca lido de
   * `provider_stats`, que só será reescrita depois desta chamada.
   */
  async globalSuccessCredit(rankingWindowStart: Date, now: Date): Promise<number> {
    const rows = await this.prisma.$queryRaw<{ credit: number | null; decided: bigint }[]>`
      SELECT
        coalesce(sum(
          CASE status WHEN 'success' THEN 1 WHEN 'partial_failure' THEN 0.5 ELSE 0 END
        ), 0) AS credit,
        count(*) AS decided
      FROM launches
      WHERE net < ${now}
        AND net >= ${rankingWindowStart}
        AND status IN ('success', 'failure', 'partial_failure')
    `;

    const decided = Number(rows[0]?.decided ?? 0);
    const credit = rows[0]?.credit ?? 0;
    return decided > 0 ? credit / decided : 0;
  }

  async upsertStats(
    providerId: number,
    data: {
      decidedTotal: number;
      successCount: number;
      failureCount: number;
      partialFailureCount: number;
      pendingCount: number;
      attemptedTotal: number;
      successCredit: number;
      trailing365: number;
      previous365: number;
      successRateRaw: number | null;
      reliability: number | null;
      momentum: number | null;
      cadence: number | null;
      activityState: "active" | "dormant" | "historical";
      peakYear: number | null;
      peakYearCount: number | null;
      firstLaunchNet: Date | null;
      lastLaunchNet: Date | null;
      reliabilityC: number;
      reliabilityM: number;
      windowStart: Date;
      computedAt: Date;
    },
  ): Promise<void> {
    await this.prisma.providerStats.upsert({
      where: { providerId },
      create: { providerId, ...data },
      update: data,
    });
  }

  /** Provedores que já NÃO têm dado na janela de ranking — a linha antiga tem que sair. */
  async deleteStatsNotIn(providerIds: number[]): Promise<number> {
    const result = await this.prisma.providerStats.deleteMany({
      where: { providerId: { notIn: providerIds } },
    });
    return result.count;
  }
}
