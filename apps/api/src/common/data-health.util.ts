import type { PrismaService } from "../prisma/prisma.service";

export interface DataHealth {
  orphanCount: number;
  missingPadCoords: number;
  missingOrbit: number;
}

/**
 * BR-01/BR-11 — os três números que denunciam mudança de contrato ou dado
 * sujo. `orphanCount` é o mais importante: status e net discordando mais que
 * o normal significa que a LL2 mudou algo. Usado por `/meta/sync` e pelo
 * bloco `meta` de todo endpoint de negócio — uma implementação só.
 */
export async function countDataHealth(prisma: PrismaService, now: Date): Promise<DataHealth> {
  const [orphans, missingCoords, missingOrbit] = await Promise.all([
    prisma.$queryRaw<{ count: bigint }[]>`
      SELECT count(*) AS count FROM launches
      WHERE NOT (
        (status::text IN ('success','failure','partial_failure','in_flight') AND net <  ${now})
        OR
        (status::text IN ('go','tbd','tbc','hold')                          AND net >= ${now})
      )
    `,
    prisma.$queryRaw<{ count: bigint }[]>`
      SELECT count(DISTINCT p.id) AS count FROM pads p
      JOIN launches l ON l.pad_id = p.id
      WHERE p.latitude IS NULL OR p.longitude IS NULL
         OR (p.latitude = 0 AND p.longitude = 0)
    `,
    prisma.$queryRaw<{ count: bigint }[]>`SELECT count(*) AS count FROM launches WHERE orbit_id IS NULL`,
  ]);

  const first = (rows: { count: bigint }[]): number => Number(rows[0]?.count ?? 0);
  return {
    orphanCount: first(orphans),
    missingPadCoords: first(missingCoords),
    missingOrbit: first(missingOrbit),
  };
}
