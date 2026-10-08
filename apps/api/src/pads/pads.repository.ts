import { Injectable } from "@nestjs/common";
import { PrismaService } from "../prisma/prisma.service";
import type { ListPadsQuery } from "./pads.schemas";

export interface PadStatsRow {
  padId: number;
  launchCount: number;
  lastLaunch: Date | null;
  nextLaunch: Date | null;
  topProviderId: number | null;
}

/**
 * "Top provider por pad" é window function (`ROW_NUMBER() OVER PARTITION`) —
 * o Prisma não expressa isso. `$queryRaw`, hidratado depois via Prisma para
 * reaproveitar o include de local/país. Ver docs/09-convencoes.md.
 */
@Injectable()
export class PadsRepository {
  constructor(private readonly prisma: PrismaService) {}

  async statsByPad(query: ListPadsQuery, now: Date): Promise<PadStatsRow[]> {
    const rows = await this.prisma.$queryRaw<
      { pad_id: number; launch_count: bigint; last_launch: Date | null; next_launch: Date | null; top_provider_id: number | null }[]
    >`
      WITH filtered AS (
        SELECT l.pad_id, l.provider_id, l.net
        FROM launches l
        LEFT JOIN pads p ON p.id = l.pad_id
        LEFT JOIN locations loc ON loc.id = p.location_id
        WHERE l.pad_id IS NOT NULL
          AND (${query.year ?? null}::int IS NULL OR extract(year FROM l.net) = ${query.year ?? null})
          AND (${query.providerId ?? null}::int[] IS NULL OR l.provider_id = ANY(${query.providerId ?? null}::int[]))
          AND (${query.status ?? null}::text[] IS NULL OR l.status::text = ANY(${query.status ?? null}::text[]))
          AND (${query.countryCode ?? null}::text[] IS NULL OR loc.country_code = ANY(${query.countryCode ?? null}::text[]))
      ),
      pad_stats AS (
        SELECT pad_id,
               count(*) AS launch_count,
               max(net) FILTER (WHERE net < ${now}) AS last_launch,
               min(net) FILTER (WHERE net >= ${now}) AS next_launch
        FROM filtered
        GROUP BY pad_id
      ),
      provider_ranked AS (
        SELECT pad_id, provider_id,
               row_number() OVER (PARTITION BY pad_id ORDER BY count(*) DESC) AS rn
        FROM filtered
        WHERE provider_id IS NOT NULL
        GROUP BY pad_id, provider_id
      )
      SELECT ps.pad_id AS pad_id, ps.launch_count AS launch_count,
             ps.last_launch AS last_launch, ps.next_launch AS next_launch,
             pr.provider_id AS top_provider_id
      FROM pad_stats ps
      LEFT JOIN provider_ranked pr ON pr.pad_id = ps.pad_id AND pr.rn = 1
      WHERE ps.launch_count >= ${query.minLaunches}
      ORDER BY ps.launch_count DESC
    `;

    return rows.map((r) => ({
      padId: r.pad_id,
      launchCount: Number(r.launch_count),
      lastLaunch: r.last_launch,
      nextLaunch: r.next_launch,
      topProviderId: r.top_provider_id,
    }));
  }

  padsWithLocation(padIds: number[]) {
    return this.prisma.pad.findMany({
      where: { id: { in: padIds } },
      include: { location: true },
    });
  }

  providersByIds(providerIds: number[]) {
    return this.prisma.provider.findMany({ where: { id: { in: providerIds } } });
  }

  padBySlug(slug: string) {
    return this.prisma.pad.findUnique({ where: { slug }, include: { location: true } });
  }

  async launchesPerYearForPad(padId: number) {
    return this.prisma.$queryRaw<{ year: number; total: bigint }[]>`
      SELECT extract(year FROM net)::int AS year, count(*) AS total
      FROM launches
      WHERE pad_id = ${padId}
      GROUP BY 1
      ORDER BY 1
    `;
  }

  recentLaunchesForPad(padId: number, now: Date, limit = 10) {
    return this.prisma.launch.findMany({
      where: { padId, net: { lt: now } },
      include: { provider: true, rocketConfig: true, orbit: true, pad: { include: { location: true } } },
      orderBy: { net: "desc" },
      take: limit,
    });
  }

  /** Contados nos filtros, mas sem coordenada usável — mapa que os descarta em silêncio mente. */
  async countOmittedWithoutCoordinates(padIds: number[]): Promise<number> {
    if (padIds.length === 0) return 0;
    const result = await this.prisma.$queryRaw<{ count: bigint }[]>`
      SELECT count(*) AS count FROM pads
      WHERE id = ANY(${padIds}::int[])
        AND (latitude IS NULL OR longitude IS NULL OR (latitude = 0 AND longitude = 0))
    `;
    return Number(result[0]?.count ?? 0);
  }
}
