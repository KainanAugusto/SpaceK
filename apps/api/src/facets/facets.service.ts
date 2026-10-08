import { Injectable } from "@nestjs/common";
import { toOrbitRef, toProviderRef, toRocketRef } from "../common/entity-refs.mapper";
import type { ApiLaunchStatus, OrbitRef, ProviderRef, RocketRef } from "../common/api-types";
import { PrismaService } from "../prisma/prisma.service";

const ALL_STATUSES: ApiLaunchStatus[] = [
  "go", "tbd", "tbc", "hold", "in_flight", "success", "failure", "partial_failure",
];

export interface FacetsResponse {
  providers: ProviderRef[];
  rockets: RocketRef[];
  orbits: OrbitRef[];
  countries: { code: string; padCount: number }[];
  statuses: ApiLaunchStatus[];
  yearRange: { from: number; to: number };
}

/**
 * Um endpoint, não cinco: a barra de filtros precisa de todos ao mesmo tempo,
 * somam poucas centenas de linhas, e só mudam quando aparece operador novo.
 * Cache de 24h — ver docs/04-api.md.
 */
@Injectable()
export class FacetsService {
  constructor(private readonly prisma: PrismaService) {}

  async get(now: Date = new Date()): Promise<FacetsResponse> {
    const [providers, rockets, orbits, countryRows, launchYearRange] = await Promise.all([
      this.prisma.provider.findMany({ orderBy: { name: "asc" } }),
      this.prisma.rocketConfig.findMany({ orderBy: { name: "asc" } }),
      this.prisma.orbit.findMany({ orderBy: { name: "asc" } }),
      this.prisma.$queryRaw<{ country_code: string; pad_count: bigint }[]>`
        SELECT loc.country_code AS country_code, count(DISTINCT p.id) AS pad_count
        FROM pads p
        JOIN locations loc ON loc.id = p.location_id
        WHERE loc.country_code IS NOT NULL
        GROUP BY loc.country_code
        ORDER BY loc.country_code
      `,
      this.prisma.launch.aggregate({ _min: { net: true }, _max: { net: true } }),
    ]);

    const fromYear = launchYearRange._min.net?.getUTCFullYear() ?? now.getUTCFullYear();
    const toYear = launchYearRange._max.net?.getUTCFullYear() ?? now.getUTCFullYear();

    return {
      providers: providers.map(toProviderRef),
      rockets: rockets.map(toRocketRef),
      orbits: orbits.map(toOrbitRef),
      countries: countryRows.map((r) => ({ code: r.country_code, padCount: Number(r.pad_count) })),
      statuses: ALL_STATUSES,
      yearRange: { from: fromYear, to: toYear },
    };
  }
}
