import { Injectable } from "@nestjs/common";
import { Prisma } from "@prisma/client";
import { PrismaService } from "../prisma/prisma.service";
import type { AnalyticsFilters } from "./analytics.schemas";

export interface YearRow {
  year: number;
  total: bigint;
  success_count: bigint;
  failure_count: bigint;
  partial_failure_count: bigint;
  pending_count: bigint;
  provider_count: bigint;
}

export interface OrbitRow {
  orbit_id: number;
  launch_count: bigint;
}

/**
 * `filtered` é a mesma CTE reaproveitada pelas três consultas de analytics —
 * um recorte comum de `launches` pelos filtros compartilhados de `04-api.md`.
 * `$queryRaw` porque agregação por ano/órbita com `FILTER` e `sharePct`
 * calculado no banco não é algo que a API de aggregate do Prisma expressa.
 */
@Injectable()
export class AnalyticsRepository {
  constructor(private readonly prisma: PrismaService) {}

  private buildConditions(filters: AnalyticsFilters): Prisma.Sql[] {
    const conditions: Prisma.Sql[] = [];

    if (filters.fromYear !== undefined) {
      conditions.push(Prisma.sql`extract(year FROM l.net) >= ${filters.fromYear}`);
    }
    if (filters.toYear !== undefined) {
      conditions.push(Prisma.sql`extract(year FROM l.net) <= ${filters.toYear}`);
    }
    if (filters.providerId) {
      conditions.push(Prisma.sql`l.provider_id = ANY(${filters.providerId}::int[])`);
    }
    if (filters.countryCode) {
      conditions.push(Prisma.sql`loc.country_code = ANY(${filters.countryCode}::text[])`);
    }
    if (filters.rocketConfigId) {
      conditions.push(Prisma.sql`l.rocket_config_id = ANY(${filters.rocketConfigId}::int[])`);
    }
    if (filters.orbitId === "none") {
      conditions.push(Prisma.sql`l.orbit_id IS NULL`);
    } else if (filters.orbitId) {
      conditions.push(Prisma.sql`l.orbit_id = ANY(${filters.orbitId}::int[])`);
    }

    return conditions;
  }

  private whereClause(filters: AnalyticsFilters, extra: Prisma.Sql[] = []): Prisma.Sql {
    const conditions = [...this.buildConditions(filters), ...extra];
    return conditions.length > 0 ? Prisma.sql`WHERE ${Prisma.join(conditions, " AND ")}` : Prisma.empty;
  }

  /**
   * BR-01 aplicado por linha: `total`/`providerCount` contam ATTEMPTED
   * (passado, resolvido) + UPCOMING (futuro, pendente) — órfãos ficam de
   * fora, exatamente como todo outro consumidor de BR-01.
   */
  async yearlyBreakdown(filters: AnalyticsFilters, now: Date): Promise<YearRow[]> {
    const where = this.whereClause(filters);

    const rows = await this.prisma.$queryRaw<YearRow[]>`
      WITH filtered AS (
        SELECT l.net, l.status, l.provider_id
        FROM launches l
        LEFT JOIN pads p ON p.id = l.pad_id
        LEFT JOIN locations loc ON loc.id = p.location_id
        ${where}
      )
      SELECT
        extract(year FROM net)::int AS year,
        count(*) FILTER (
          WHERE (status IN ('success','failure','in_flight','partial_failure') AND net < ${now})
             OR (status IN ('go','tbd','tbc','hold') AND net >= ${now})
        ) AS total,
        count(*) FILTER (WHERE status = 'success' AND net < ${now}) AS success_count,
        count(*) FILTER (WHERE status = 'failure' AND net < ${now}) AS failure_count,
        count(*) FILTER (WHERE status = 'partial_failure' AND net < ${now}) AS partial_failure_count,
        count(*) FILTER (WHERE status IN ('go','tbd','tbc','hold') AND net >= ${now}) AS pending_count,
        count(DISTINCT provider_id) FILTER (
          WHERE provider_id IS NOT NULL
            AND ((status IN ('success','failure','in_flight','partial_failure') AND net < ${now})
              OR (status IN ('go','tbd','tbc','hold') AND net >= ${now}))
        ) AS provider_count
      FROM filtered
      GROUP BY 1
      ORDER BY 1
    `;

    return rows;
  }

  /** Contagem filtrada total — `scope.launchCount`, o denominador que a UI é obrigada a exibir (BR-13). */
  async scopeLaunchCount(filters: AnalyticsFilters): Promise<number> {
    const where = this.whereClause(filters);
    const rows = await this.prisma.$queryRaw<{ count: bigint }[]>`
      SELECT count(*) AS count
      FROM launches l
      LEFT JOIN pads p ON p.id = l.pad_id
      LEFT JOIN locations loc ON loc.id = p.location_id
      ${where}
    `;
    return Number(rows[0]?.count ?? 0);
  }

  /**
   * `unknownCount` nunca descartado (BR-11): descartar encolheria o
   * denominador e infla todas as fatias conhecidas.
   */
  async orbitBreakdown(
    filters: AnalyticsFilters,
  ): Promise<{ orbits: OrbitRow[]; knownCount: number; unknownCount: number }> {
    const whereKnown = this.whereClause(filters, [Prisma.sql`l.orbit_id IS NOT NULL`]);
    const whereAll = this.whereClause(filters);

    const [orbitRows, totals] = await Promise.all([
      this.prisma.$queryRaw<OrbitRow[]>`
        SELECT l.orbit_id AS orbit_id, count(*) AS launch_count
        FROM launches l
        LEFT JOIN pads p ON p.id = l.pad_id
        LEFT JOIN locations loc ON loc.id = p.location_id
        ${whereKnown}
        GROUP BY l.orbit_id
        ORDER BY launch_count DESC
      `,
      this.prisma.$queryRaw<{ known: bigint; unknown: bigint }[]>`
        SELECT
          count(*) FILTER (WHERE l.orbit_id IS NOT NULL) AS known,
          count(*) FILTER (WHERE l.orbit_id IS NULL) AS unknown
        FROM launches l
        LEFT JOIN pads p ON p.id = l.pad_id
        LEFT JOIN locations loc ON loc.id = p.location_id
        ${whereAll}
      `,
    ]);

    return {
      orbits: orbitRows,
      knownCount: Number(totals[0]?.known ?? 0),
      unknownCount: Number(totals[0]?.unknown ?? 0),
    };
  }

  orbitsByIds(ids: number[]) {
    return this.prisma.orbit.findMany({ where: { id: { in: ids } } });
  }

  /** Operadores com atividade dentro do recorte filtrado — insumo de `/analytics/providers`. */
  async providerIdsInScope(filters: AnalyticsFilters): Promise<number[]> {
    const where = this.whereClause(filters, [Prisma.sql`l.provider_id IS NOT NULL`]);
    const rows = await this.prisma.$queryRaw<{ provider_id: number }[]>`
      SELECT DISTINCT l.provider_id AS provider_id
      FROM launches l
      LEFT JOIN pads p ON p.id = l.pad_id
      LEFT JOIN locations loc ON loc.id = p.location_id
      ${where}
    `;
    return rows.map((r) => r.provider_id);
  }
}
