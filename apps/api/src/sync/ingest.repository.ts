import { Injectable } from "@nestjs/common";
import type { Prisma } from "@prisma/client";
import { PrismaService } from "../prisma/prisma.service";
import type { MappedLaunchWithDimensions } from "../spacedevs/spacedevs.mapper";

type Tx = Prisma.TransactionClient;

/**
 * Upsert de uma página inteira numa única transação — nada é gravado pela
 * metade (docs/05, "Lock e concorrência"). Ordem por FK: location -> pad,
 * depois provider/rocketConfig/orbit, launch por último (referencia todos).
 *
 * Idempotente por construção: todo upsert é por chave única (`id` da LL2 nas
 * dimensões, `externalId` no lançamento). Rodar a mesma página duas vezes não
 * duplica nem uma linha.
 */
@Injectable()
export class IngestRepository {
  constructor(private readonly prisma: PrismaService) {}

  async upsertPage(items: readonly MappedLaunchWithDimensions[]): Promise<number> {
    return this.prisma.$transaction(async (tx) => {
      for (const item of items) {
        await this.upsertOne(tx, item);
      }
      return items.length;
    });
  }

  private async upsertOne(tx: Tx, item: MappedLaunchWithDimensions): Promise<void> {
    const { launch, provider, rocketConfig, location, pad, orbit } = item;

    if (location) {
      await tx.location.upsert({
        where: { id: location.id },
        create: location,
        update: {
          slug: location.slug,
          name: location.name,
          countryCode: location.countryCode,
          countryName: location.countryName,
          timezoneName: location.timezoneName,
        },
      });
    }

    if (pad) {
      await tx.pad.upsert({
        where: { id: pad.id },
        create: pad,
        update: {
          slug: pad.slug,
          name: pad.name,
          latitude: pad.latitude,
          longitude: pad.longitude,
          locationId: pad.locationId,
        },
      });
    }

    if (provider) {
      await tx.provider.upsert({
        where: { id: provider.id },
        create: provider,
        update: {
          slug: provider.slug,
          name: provider.name,
          abbrev: provider.abbrev,
          type: provider.type,
        },
      });
    }

    if (rocketConfig) {
      await tx.rocketConfig.upsert({
        where: { id: rocketConfig.id },
        create: rocketConfig,
        update: {
          slug: rocketConfig.slug,
          name: rocketConfig.name,
          fullName: rocketConfig.fullName,
          variant: rocketConfig.variant,
          families: rocketConfig.families,
        },
      });
    }

    if (orbit) {
      await tx.orbit.upsert({
        where: { id: orbit.id },
        create: orbit,
        update: { name: orbit.name, abbrev: orbit.abbrev, celestialBody: orbit.celestialBody },
      });
    }

    await tx.launch.upsert({
      where: { externalId: launch.externalId },
      create: launch,
      update: launch,
    });
  }
}
