import { Injectable } from "@nestjs/common";
import { Prisma, type ActivityState, type Provider, type ProviderStats } from "@prisma/client";
import { PrismaService } from "../prisma/prisma.service";
import { LAUNCH_INCLUDE } from "../launches/launches.repository";
import type { ListProvidersQuery } from "./providers.schemas";

/** Bem antes de qualquer lançamento real (Sputnik 1 é 1957) — janela "sem corte" para `window=all`. */
const EPOCH = new Date("1900-01-01T00:00:00.000Z");

export interface RankedProvider {
  provider: Provider;
  stats: ProviderStats;
}

export interface AllTimeRankedProvider {
  provider: Provider;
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
  };
}

@Injectable()
export class ProvidersRepository {
  constructor(private readonly prisma: PrismaService) {}

  async listRanked(
    query: ListProvidersQuery,
  ): Promise<{ items: RankedProvider[]; total: number }> {
    const where: Prisma.ProviderStatsWhereInput = {
      decidedTotal: { gte: query.minDecided },
      ...(query.activityState ? { activityState: query.activityState } : {}),
      provider: {
        ...(query.countryCode ? { countryCodes: { hasSome: query.countryCode } } : {}),
        ...(query.type ? { type: query.type } : {}),
      },
    };

    const orderBy = this.buildOrderBy(query.sort);

    const [rows, total] = await this.prisma.$transaction([
      this.prisma.providerStats.findMany({
        where,
        include: { provider: true },
        orderBy,
        skip: (query.page - 1) * query.pageSize,
        take: query.pageSize,
      }),
      this.prisma.providerStats.count({ where }),
    ]);

    return {
      items: rows.map((r) => ({ provider: r.provider, stats: r })),
      total,
    };
  }

  private buildOrderBy(
    sort: ListProvidersQuery["sort"],
  ): Prisma.ProviderStatsOrderByWithRelationInput[] {
    switch (sort) {
      case "reliability":
        return [{ reliability: { sort: "desc", nulls: "last" } }];
      case "total":
        return [{ decidedTotal: "desc" }];
      case "cadence":
        return [{ cadence: { sort: "desc", nulls: "last" } }];
      case "momentum":
        return [{ momentum: { sort: "desc", nulls: "last" } }];
      default:
        return [{ trailing365: "desc" }];
    }
  }

  /**
   * `window=all` — fatia histórica (BR-07). Reaproveita a mesma agregação de
   * `ProviderStatsRepository.aggregateByProvider`, só que sem corte de janela
   * (`EPOCH`), para nunca ter duas queries divergentes computando "atividade
   * por operador". Filtro e paginação em memória: o corpus inteiro de
   * operadores é ~50 linhas (ADR 0010).
   */
  async listAllTime(
    query: ListProvidersQuery,
    aggregateRows: AllTimeRankedProvider["row"][],
    providerIds: number[],
  ): Promise<{ items: AllTimeRankedProvider[]; total: number }> {
    const providers = await this.prisma.provider.findMany({ where: { id: { in: providerIds } } });
    const providerById = new Map(providers.map((p) => [p.id, p]));

    let items: AllTimeRankedProvider[] = aggregateRows
      .map((row, i) => ({ provider: providerById.get(providerIds[i]!), row }))
      .filter((x): x is AllTimeRankedProvider => x.provider !== undefined)
      .filter((x) => x.row.decidedTotal >= query.minDecided)
      .filter((x) => !query.activityState || x.row.activityState === query.activityState)
      .filter((x) => !query.type || x.provider.type === query.type)
      .filter(
        (x) => !query.countryCode || query.countryCode.some((c) => x.provider.countryCodes.includes(c)),
      );

    items = this.sortAllTime(items, query.sort);

    const total = items.length;
    const start = (query.page - 1) * query.pageSize;
    return { items: items.slice(start, start + query.pageSize), total };
  }

  private sortAllTime(items: AllTimeRankedProvider[], sort: ListProvidersQuery["sort"]): AllTimeRankedProvider[] {
    const byDesc = (fn: (x: AllTimeRankedProvider) => number) => [...items].sort((a, b) => fn(b) - fn(a));
    switch (sort) {
      case "total":
        return byDesc((x) => x.row.decidedTotal);
      case "cadence":
      case "momentum":
      case "reliability":
        // Nenhuma das três existe em window=all (BR-07) — cai para atividade,
        // e o controller já rejeitou sort=reliability antes de chegar aqui.
        return byDesc((x) => x.row.trailing365);
      default:
        return byDesc((x) => x.row.trailing365);
    }
  }

  findBySlug(slug: string) {
    return this.prisma.provider.findUnique({ where: { slug } });
  }

  findStatsByProviderId(providerId: number) {
    return this.prisma.providerStats.findUnique({ where: { providerId } });
  }

  /** Foguetes voados pelo operador, all-time — não recortado por BR-07. */
  async rocketsForProvider(providerId: number) {
    const rows = await this.prisma.$queryRaw<{ rocket_config_id: number; launch_count: bigint }[]>`
      SELECT rocket_config_id, count(*) AS launch_count
      FROM launches
      WHERE provider_id = ${providerId} AND rocket_config_id IS NOT NULL
      GROUP BY rocket_config_id
      ORDER BY launch_count DESC
    `;
    const rockets = await this.prisma.rocketConfig.findMany({
      where: { id: { in: rows.map((r) => r.rocket_config_id) } },
    });
    const byId = new Map(rockets.map((r) => [r.id, r]));
    return rows
      .map((r) => ({ rocket: byId.get(r.rocket_config_id), launchCount: Number(r.launch_count) }))
      .filter((r): r is { rocket: NonNullable<typeof r.rocket>; launchCount: number } => r.rocket !== undefined);
  }

  /** Órbitas atingidas pelo operador, all-time. `orbit_id IS NULL` (BR-11) fica de fora — é fato do lançamento, não do operador. */
  async orbitsForProvider(providerId: number) {
    const rows = await this.prisma.$queryRaw<{ orbit_id: number; launch_count: bigint }[]>`
      SELECT orbit_id, count(*) AS launch_count
      FROM launches
      WHERE provider_id = ${providerId} AND orbit_id IS NOT NULL
      GROUP BY orbit_id
      ORDER BY launch_count DESC
    `;
    const orbits = await this.prisma.orbit.findMany({ where: { id: { in: rows.map((r) => r.orbit_id) } } });
    const byId = new Map(orbits.map((o) => [o.id, o]));
    return rows
      .map((r) => ({ orbit: byId.get(r.orbit_id), launchCount: Number(r.launch_count) }))
      .filter((r): r is { orbit: NonNullable<typeof r.orbit>; launchCount: number } => r.orbit !== undefined);
  }

  async launchesPerYearForProvider(providerId: number) {
    return this.prisma.$queryRaw<
      { year: number; total: bigint; success_count: bigint; failure_count: bigint; partial_failure_count: bigint }[]
    >`
      SELECT
        extract(year FROM net)::int AS year,
        count(*) AS total,
        count(*) FILTER (WHERE status = 'success') AS success_count,
        count(*) FILTER (WHERE status = 'failure') AS failure_count,
        count(*) FILTER (WHERE status = 'partial_failure') AS partial_failure_count
      FROM launches
      WHERE provider_id = ${providerId}
      GROUP BY 1
      ORDER BY 1
    `;
  }

  recentLaunchesForProvider(providerId: number, now: Date, limit = 10) {
    return this.prisma.launch.findMany({
      where: { providerId, net: { lt: now } },
      include: LAUNCH_INCLUDE,
      orderBy: { net: "desc" },
      take: limit,
    });
  }

  upcomingLaunchesForProvider(providerId: number, now: Date, limit = 10) {
    return this.prisma.launch.findMany({
      where: { providerId, net: { gte: now } },
      include: LAUNCH_INCLUDE,
      orderBy: { net: "asc" },
      take: limit,
    });
  }

  static readonly EPOCH = EPOCH;
}
