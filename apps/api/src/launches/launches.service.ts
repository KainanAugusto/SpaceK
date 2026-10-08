import { Injectable } from "@nestjs/common";
import { FULL_HISTORY_WINDOW_LABEL, buildResponseMeta } from "../common/response-meta.util";
import type { LaunchDetail, LaunchSummary, Paginated, ResponseMeta } from "../common/api-types";
import { ProblemException } from "../common/problem.exception";
import { PrismaService } from "../prisma/prisma.service";
import { toLaunchDetail, toLaunchSummary } from "./launches.mapper";
import { LaunchesRepository } from "./launches.repository";
import type { ListLaunchesQuery, TimelineQuery } from "./launches.schemas";
import { type HeroStep, selectHero } from "./rules/hero";

export interface NextLaunchResponse {
  next: LaunchDetail | null;
  heroStep: HeroStep | null;
  isFallbackToPast: boolean;
  reason: "no_upcoming_launch" | null;
  meta: ResponseMeta;
}

export interface TimelineResponse {
  items: LaunchSummary[];
  window: { from: string; to: string };
  meta: ResponseMeta;
}

const EARLIEST_LAUNCH_YEAR = 1957; // Sputnik 1 — ver docs/03, BR-13
const YEAR_LOOKAHEAD = 5;

@Injectable()
export class LaunchesService {
  constructor(
    private readonly repository: LaunchesRepository,
    private readonly prisma: PrismaService,
  ) {}

  async list(
    query: ListLaunchesQuery,
    now: Date = new Date(),
  ): Promise<Paginated<LaunchSummary> & { meta: ResponseMeta }> {
    this.validateFilters(query, now);

    const { items, total } = await this.repository.list(query, now);
    const meta = await buildResponseMeta(this.prisma, FULL_HISTORY_WINDOW_LABEL, now);

    return {
      items: items.map((launch) => toLaunchSummary(launch, now)),
      page: query.page,
      pageSize: query.pageSize,
      total,
      totalPages: total === 0 ? 0 : Math.ceil(total / query.pageSize),
      meta,
    };
  }

  async detail(slug: string, now: Date = new Date()): Promise<LaunchDetail & { meta: ResponseMeta }> {
    const launch = await this.repository.findBySlug(slug);
    if (!launch) throw ProblemException.notFound("LAUNCH_NOT_FOUND", "Launch", slug);

    const meta = await buildResponseMeta(this.prisma, FULL_HISTORY_WINDOW_LABEL, now);
    return { ...toLaunchDetail(launch, now), meta };
  }

  async next(now: Date = new Date()): Promise<NextLaunchResponse> {
    const candidates = await this.repository.findHeroCandidates(now);
    const hero = selectHero(candidates);
    const meta = await buildResponseMeta(this.prisma, FULL_HISTORY_WINDOW_LABEL, now);

    if (!hero) {
      // Banco vazio (ex.: antes do backfill terminar) — estado legítimo,
      // nunca 404. BR-09: nunca inventar herói.
      return { next: null, heroStep: null, isFallbackToPast: false, reason: "no_upcoming_launch", meta };
    }

    return {
      next: toLaunchDetail(hero.launch, now),
      heroStep: hero.step,
      isFallbackToPast: hero.isFallbackToPast,
      reason: null,
      meta,
    };
  }

  async timeline(query: TimelineQuery, now: Date = new Date()): Promise<TimelineResponse> {
    const from = new Date(now.getTime() - query.lookbackDays * 86_400_000);
    const to = new Date(now.getTime() + query.lookaheadDays * 86_400_000);

    const items = await this.repository.findTimeline(query.lookbackDays, query.lookaheadDays, now);
    const meta = await buildResponseMeta(this.prisma, FULL_HISTORY_WINDOW_LABEL, now);

    return {
      items: items.map((launch) => toLaunchSummary(launch, now)),
      window: { from: from.toISOString(), to: to.toISOString() },
      meta,
    };
  }

  /** `year` + `from`/`to` juntos, ou `year` fora de 1957..ano+5 -> erro específico, não genérico. */
  private validateFilters(query: ListLaunchesQuery, now: Date): void {
    if (query.year !== undefined && (query.from !== undefined || query.to !== undefined)) {
      throw ProblemException.conflictingFilters("`year` cannot be combined with `from`/`to`.");
    }

    if (query.year !== undefined) {
      const maxYear = now.getUTCFullYear() + YEAR_LOOKAHEAD;
      if (query.year < EARLIEST_LAUNCH_YEAR || query.year > maxYear) {
        throw new ProblemException({
          status: 400,
          code: "YEAR_OUT_OF_RANGE",
          title: "Year out of range",
          detail: `\`year\` must be between ${EARLIEST_LAUNCH_YEAR} and ${maxYear}.`,
        });
      }
    }
  }
}
