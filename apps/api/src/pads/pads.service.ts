import { Injectable } from "@nestjs/common";
import { toLaunchSummary } from "../launches/launches.mapper";
import { toPadRef, toProviderRef } from "../common/entity-refs.mapper";
import { FULL_HISTORY_WINDOW_LABEL, buildResponseMeta } from "../common/response-meta.util";
import type { PadRef, ProviderRef, ResponseMeta } from "../common/api-types";
import { ProblemException } from "../common/problem.exception";
import { PrismaService } from "../prisma/prisma.service";
import { PadsRepository } from "./pads.repository";
import type { ListPadsQuery } from "./pads.schemas";

export interface PadListItem {
  pad: PadRef;
  launchCount: number;
  lastLaunch: string | null;
  nextLaunch: string | null;
  topProvider: ProviderRef | null;
}

export interface PadListResponse {
  items: PadListItem[];
  omittedWithoutCoordinates: number;
  meta: ResponseMeta;
}

@Injectable()
export class PadsService {
  constructor(
    private readonly repository: PadsRepository,
    private readonly prisma: PrismaService,
  ) {}

  async list(query: ListPadsQuery, now: Date = new Date()): Promise<PadListResponse> {
    const stats = await this.repository.statsByPad(query, now);
    const padIds = stats.map((s) => s.padId);

    const providerIds = [...new Set(stats.map((s) => s.topProviderId).filter((id): id is number => id !== null))];

    const [pads, providers, omittedWithoutCoordinates, meta] = await Promise.all([
      this.repository.padsWithLocation(padIds),
      this.repository.providersByIds(providerIds),
      this.repository.countOmittedWithoutCoordinates(padIds),
      buildResponseMeta(this.prisma, FULL_HISTORY_WINDOW_LABEL, now),
    ]);

    const padById = new Map(pads.map((p) => [p.id, p]));
    const providerById = new Map(providers.map((p) => [p.id, p]));

    const items: PadListItem[] = [];
    for (const stat of stats) {
      const pad = padById.get(stat.padId);
      if (!pad) continue; // defensivo — não deveria acontecer, FK garante

      items.push({
        pad: toPadRef(pad),
        launchCount: stat.launchCount,
        lastLaunch: stat.lastLaunch?.toISOString() ?? null,
        nextLaunch: stat.nextLaunch?.toISOString() ?? null,
        topProvider:
          stat.topProviderId !== null
            ? providerById.get(stat.topProviderId)
              ? toProviderRef(providerById.get(stat.topProviderId)!)
              : null
            : null,
      });
    }

    return { items, omittedWithoutCoordinates, meta };
  }

  async detail(slug: string, now: Date = new Date()) {
    const pad = await this.repository.padBySlug(slug);
    if (!pad) throw ProblemException.notFound("PAD_NOT_FOUND", "Pad", slug);

    const [launchesPerYear, recentLaunches, meta] = await Promise.all([
      this.repository.launchesPerYearForPad(pad.id),
      this.repository.recentLaunchesForPad(pad.id, now),
      buildResponseMeta(this.prisma, FULL_HISTORY_WINDOW_LABEL, now),
    ]);

    return {
      pad: toPadRef(pad),
      launchCount: launchesPerYear.reduce((sum, row) => sum + Number(row.total), 0),
      launchesPerYear: launchesPerYear.map((row) => ({ year: row.year, total: Number(row.total) })),
      recentLaunches: recentLaunches.map((l) => toLaunchSummary(l, now)),
      meta,
    };
  }
}
