import { Injectable } from "@nestjs/common";
import { Prisma, type NetPrecision } from "@prisma/client";
import { PrismaService } from "../prisma/prisma.service";
import { HERO_STATUS_ALLOWED } from "../intelligence/constants";
import { TIER_DAY, TIER_MONTH, tierRank } from "./rules/countdown-mode";
import type { HeroCandidates } from "./rules/hero";
import type { LaunchWithRelations } from "./launches.mapper";
import type { ListLaunchesQuery } from "./launches.schemas";

/** Reusado em toda consulta de lançamento — uma única definição do grafo carregado. */
export const LAUNCH_INCLUDE = {
  provider: true,
  rocketConfig: true,
  orbit: true,
  pad: { include: { location: true } },
} satisfies Prisma.LaunchInclude;

const ATTEMPTED_STATUSES = [
  "success",
  "failure",
  "in_flight",
  "partial_failure",
] as const;
const CONCLUDED_STATUSES = ["success", "failure", "partial_failure"] as const;
const UPCOMING_STATUSES = ["go", "tbd", "tbc", "hold"] as const;

/**
 * Tiers com `tierRank <= day` — o corte de BR-09 degrau 1. Computado uma vez
 * a partir do enum, não hardcoded, para nunca divergir de `countdown-mode.ts`.
 */
const NET_PRECISIONS_UP_TO_DAY = allPrecisionsWithRankAtMost(TIER_DAY);
const NET_PRECISIONS_UP_TO_MONTH = allPrecisionsWithRankAtMost(TIER_MONTH);

function allPrecisionsWithRankAtMost(maxRank: number): NetPrecision[] {
  const all: NetPrecision[] = [
    "second",
    "minute",
    "hour",
    "day",
    "month",
    "quarter_1",
    "quarter_2",
    "quarter_3",
    "quarter_4",
    "half_1",
    "half_2",
    "year",
    "unknown",
  ];
  return all.filter((p) => tierRank(p) <= maxRank);
}

export interface ListLaunchesResult {
  items: LaunchWithRelations[];
  total: number;
}

@Injectable()
export class LaunchesRepository {
  constructor(private readonly prisma: PrismaService) {}

  async list(query: ListLaunchesQuery, now: Date): Promise<ListLaunchesResult> {
    if (query.q) return this.searchByName(query, now);

    const where = this.buildWhere(query, now);
    const orderBy = this.buildOrderBy(
      query.sort === "relevance" ? "-net" : query.sort,
    );

    const [items, total] = await this.prisma.$transaction([
      this.prisma.launch.findMany({
        where,
        include: LAUNCH_INCLUDE,
        orderBy,
        skip: (query.page - 1) * query.pageSize,
        take: query.pageSize,
      }),
      this.prisma.launch.count({ where }),
    ]);

    return { items, total };
  }

  /**
   * `<%` (word_similarity), nunca `%` (similarity) — medido: `%` tem recall
   * ZERO nos nomes longos da LL2 ("Falcon 9 Block 5 | Starlink Group 12-5").
   * Ver docs/02-modelo-de-dados.md. `$queryRaw` porque o Prisma não tem esse
   * operador; hidrata via `findMany` para reaproveitar o include padrão.
   */
  private async searchByName(
    query: ListLaunchesQuery,
    now: Date,
  ): Promise<ListLaunchesResult> {
    const term = query.q as string;
    const offset = (query.page - 1) * query.pageSize;

    const filters: Prisma.Sql[] = [
      Prisma.sql`immutable_unaccent(${term}) <% immutable_unaccent(l.name)`,
    ];
    if (query.year !== undefined) {
      filters.push(
        Prisma.sql`l.net >= ${new Date(Date.UTC(query.year, 0, 1))} AND l.net < ${new Date(Date.UTC(query.year + 1, 0, 1))}`,
      );
    } else {
      if (query.from !== undefined)
        filters.push(Prisma.sql`l.net >= ${query.from}`);
      if (query.to !== undefined)
        filters.push(Prisma.sql`l.net <= ${query.to}`);
    }
    if (query.providerId)
      filters.push(
        Prisma.sql`l.provider_id IN (${Prisma.join(query.providerId)})`,
      );
    if (query.rocketConfigId)
      filters.push(
        Prisma.sql`l.rocket_config_id IN (${Prisma.join(query.rocketConfigId)})`,
      );
    if (query.padId)
      filters.push(Prisma.sql`l.pad_id IN (${Prisma.join(query.padId)})`);
    if (query.orbitId === "none") filters.push(Prisma.sql`l.orbit_id IS NULL`);
    else if (query.orbitId)
      filters.push(Prisma.sql`l.orbit_id IN (${Prisma.join(query.orbitId)})`);
    if (query.countryCode)
      filters.push(
        Prisma.sql`EXISTS (SELECT 1 FROM pads p JOIN locations loc ON loc.id = p.location_id WHERE p.id = l.pad_id AND loc.country_code IN (${Prisma.join(query.countryCode)}))`,
      );
    if (query.status)
      filters.push(
        Prisma.sql`l.status::text IN (${Prisma.join(query.status)})`,
      );
    else if (query.outcome === "decided")
      filters.push(
        Prisma.sql`l.status::text IN (${Prisma.join([...CONCLUDED_STATUSES])}) AND l.net < ${now}`,
      );
    else if (query.outcome === "pending")
      filters.push(
        Prisma.sql`l.status::text IN (${Prisma.join([...UPCOMING_STATUSES])})`,
      );
    const where = Prisma.join(filters, " AND ");
    const order =
      query.sort === "name"
        ? Prisma.sql`l.name ASC, l.id ASC`
        : query.sort === "net"
          ? Prisma.sql`l.net ASC, l.id ASC`
          : query.sort === "relevance"
            ? Prisma.sql`word_similarity(immutable_unaccent(${term}), immutable_unaccent(l.name)) DESC, l.net DESC, l.id ASC`
            : Prisma.sql`l.net DESC, l.id ASC`;

    const [matches, countRows] = await this.prisma.$transaction([
      this.prisma.$queryRaw<{ id: string }[]>`
        SELECT l.id FROM launches l
        WHERE ${where}
        ORDER BY ${order}
        LIMIT ${query.pageSize} OFFSET ${offset}
      `,
      this.prisma.$queryRaw<{ count: bigint }[]>`
        SELECT count(*) AS count FROM launches l
        WHERE ${where}
      `,
    ]);

    const ids = matches.map((m) => m.id);
    if (ids.length === 0) return { items: [], total: 0 };

    const rows = await this.prisma.launch.findMany({
      where: { id: { in: ids } },
      include: LAUNCH_INCLUDE,
    });

    // `findMany({ id: { in } })` não preserva ordem — reordena pela relevância.
    const byId = new Map(rows.map((r) => [r.id, r]));
    const items = ids
      .map((id) => byId.get(id))
      .filter((r): r is LaunchWithRelations => r !== undefined);

    return { items, total: Number(countRows[0]?.count ?? 0) };
  }

  async findBySlug(slug: string): Promise<LaunchWithRelations | null> {
    return this.prisma.launch.findUnique({
      where: { slug },
      include: LAUNCH_INCLUDE,
    });
  }

  /** As cinco consultas específicas de BR-09 — nenhuma delas busca "tudo". */
  async findHeroCandidates(
    now: Date,
  ): Promise<HeroCandidates<LaunchWithRelations>> {
    const [inFlight, exactOrDay, throughMonth, anyUpcoming, lastConcluded] =
      await Promise.all([
        this.prisma.launch.findFirst({
          where: { status: "in_flight", net: { lt: now } },
          include: LAUNCH_INCLUDE,
          orderBy: { net: "desc" },
        }),
        this.prisma.launch.findFirst({
          where: {
            status: { in: [...HERO_STATUS_ALLOWED] },
            net: { gte: now },
            netPrecision: { in: NET_PRECISIONS_UP_TO_DAY },
          },
          include: LAUNCH_INCLUDE,
          orderBy: { net: "asc" },
        }),
        this.prisma.launch.findFirst({
          where: {
            status: { in: [...HERO_STATUS_ALLOWED] },
            net: { gte: now },
            netPrecision: { in: NET_PRECISIONS_UP_TO_MONTH },
          },
          include: LAUNCH_INCLUDE,
          orderBy: { net: "asc" },
        }),
        this.prisma.launch.findFirst({
          where: { status: { in: [...UPCOMING_STATUSES] }, net: { gte: now } },
          include: LAUNCH_INCLUDE,
          orderBy: { net: "asc" },
        }),
        this.prisma.launch.findFirst({
          where: { status: { in: [...CONCLUDED_STATUSES] }, net: { lt: now } },
          include: LAUNCH_INCLUDE,
          orderBy: { net: "desc" },
        }),
      ]);

    return { inFlight, exactOrDay, throughMonth, anyUpcoming, lastConcluded };
  }

  /**
   * BR-08 — janela ROLANTE (`net` entre `now-lookback` e `now+lookahead`),
   * nunca `date_trunc('week')`: semana-calendário fica vazia às 00:05 de
   * segunda. Lado futuro só tier ≤ day; lado passado, todo ATTEMPTED.
   */
  async findTimeline(
    lookbackDays: number,
    lookaheadDays: number,
    now: Date,
  ): Promise<LaunchWithRelations[]> {
    const from = new Date(now.getTime() - lookbackDays * 86_400_000);
    const to = new Date(now.getTime() + lookaheadDays * 86_400_000);

    return this.prisma.launch.findMany({
      where: {
        net: { gte: from, lte: to },
        OR: [
          { net: { lt: now }, status: { in: [...ATTEMPTED_STATUSES] } },
          {
            net: { gte: now },
            status: { in: [...UPCOMING_STATUSES] },
            netPrecision: { in: NET_PRECISIONS_UP_TO_DAY },
          },
        ],
      },
      include: LAUNCH_INCLUDE,
      orderBy: { net: "asc" },
    });
  }

  /**
   * Cláusulas independentes em `AND`, nunca escritas progressivamente no
   * mesmo `where.net` — combinar `year` (que já fixa `lt`) com
   * `outcome=decided` (que também quer fixar `lt: now`) sobrescreveria o
   * limite superior do ano se os dois escrevessem na mesma chave. `AND` de
   * cláusulas separadas não tem esse risco: cada filtro é a interseção.
   */
  private buildWhere(
    query: ListLaunchesQuery,
    now: Date,
  ): Prisma.LaunchWhereInput {
    const and: Prisma.LaunchWhereInput[] = [];

    if (query.year !== undefined) {
      and.push({
        net: {
          gte: new Date(Date.UTC(query.year, 0, 1)),
          lt: new Date(Date.UTC(query.year + 1, 0, 1)),
        },
      });
    } else if (query.from !== undefined || query.to !== undefined) {
      and.push({
        net: {
          ...(query.from !== undefined ? { gte: query.from } : {}),
          ...(query.to !== undefined ? { lte: query.to } : {}),
        },
      });
    }

    if (query.providerId) and.push({ providerId: { in: query.providerId } });
    if (query.countryCode) {
      and.push({
        pad: { location: { countryCode: { in: query.countryCode } } },
      });
    }
    if (query.rocketConfigId)
      and.push({ rocketConfigId: { in: query.rocketConfigId } });

    if (query.orbitId === "none") {
      and.push({ orbitId: null });
    } else if (query.orbitId) {
      and.push({ orbitId: { in: query.orbitId } });
    }

    if (query.padId) and.push({ padId: { in: query.padId } });

    if (query.status) {
      and.push({ status: { in: query.status } });
    } else if (query.outcome === "decided") {
      and.push(
        { status: { in: [...CONCLUDED_STATUSES] } },
        { net: { lt: now } },
      );
    } else if (query.outcome === "pending") {
      and.push({ status: { in: [...UPCOMING_STATUSES] } });
    }

    return and.length > 0 ? { AND: and } : {};
  }

  private buildOrderBy(
    sort: "-net" | "net" | "name",
  ): Prisma.LaunchOrderByWithRelationInput {
    switch (sort) {
      case "net":
        return { net: "asc" };
      case "name":
        return { name: "asc" };
      default:
        return { net: "desc" };
    }
  }
}
