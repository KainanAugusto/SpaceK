import { Injectable } from "@nestjs/common";
import { PrismaService } from "../prisma/prisma.service";
import type {
  MappedProviderDetailed,
  MappedRocketConfigDetailed,
} from "../spacedevs/spacedevs.mapper";

/**
 * Upsert das dimensões no modo `detailed` — só os campos que `mode=detailed`
 * acrescenta (contadores da LL2, país, ano de fundação...). Nunca zera o que
 * o backfill/delta já escreveram com o shape leve (slug, name, abbrev, type):
 * cada campo aqui é adicional, não substitutivo.
 */
@Injectable()
export class DimensionsRepository {
  constructor(private readonly prisma: PrismaService) {}

  async upsertRocketConfig(config: MappedRocketConfigDetailed): Promise<void> {
    const data = {
      slug: config.slug,
      name: config.name,
      fullName: config.fullName,
      variant: config.variant,
      families: config.families,
      active: config.active,
      reusable: config.reusable,
      maidenFlight: config.maidenFlight,
      wikiUrl: config.wikiUrl,
      imageUrl: config.imageUrl,
      llTotalLaunchCount: config.llTotalLaunchCount,
      llSuccessfulLaunches: config.llSuccessfulLaunches,
      llFailedLaunches: config.llFailedLaunches,
    };

    await this.prisma.rocketConfig.upsert({
      where: { id: config.id },
      create: { id: config.id, ...data },
      update: data,
    });
  }

  async upsertProvider(agency: MappedProviderDetailed): Promise<void> {
    const data = {
      slug: agency.slug,
      name: agency.name,
      abbrev: agency.abbrev,
      type: agency.type,
      countryCodes: agency.countryCodes,
      foundingYear: agency.foundingYear,
      parentName: agency.parentName,
      logoUrl: agency.logoUrl,
      wikiUrl: agency.wikiUrl,
      llTotalLaunchCount: agency.llTotalLaunchCount,
      llSuccessfulLaunches: agency.llSuccessfulLaunches,
      llFailedLaunches: agency.llFailedLaunches,
      llPendingLaunches: agency.llPendingLaunches,
      llConsecutiveSuccesses: agency.llConsecutiveSuccesses,
      llSuccessfulLandings: agency.llSuccessfulLandings,
      llAttemptedLandings: agency.llAttemptedLandings,
    };

    await this.prisma.provider.upsert({
      where: { id: agency.id },
      create: { id: agency.id, ...data },
      update: data,
    });
  }
}
