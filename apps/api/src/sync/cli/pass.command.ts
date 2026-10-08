#!/usr/bin/env -S pnpm exec tsx
import "reflect-metadata";
import { parseArgs } from "node:util";
import { z } from "zod";
import { Logger } from "@nestjs/common";
import { PrismaService } from "../../prisma/prisma.service";
import { RateLimiterService } from "../../spacedevs/rate-limiter.service";
import { SpaceDevsClient } from "../../spacedevs/spacedevs.client";
import { HttpTransport } from "../../spacedevs/transport/http.transport";
import { DeltaService } from "../delta.service";
import { DerivedService } from "../derived.service";
import { DimensionsRepository } from "../dimensions.repository";
import { DimensionsService } from "../dimensions.service";
import { IngestRepository } from "../ingest.repository";
import { ReconcileService } from "../reconcile.service";
import { SyncCursorService } from "../sync-cursor.service";
import { SyncRunService } from "../sync-run.service";
import { UpcomingNearService } from "../upcoming-near.service";
import { ProviderStatsRepository } from "../../providers/provider-stats.repository";

/**
 * Dispara UMA lane manualmente, fora do cron. Script standalone — mesmo
 * padrão de `backfill.command.ts`. `derived` nunca corre implícito aqui:
 * quem quer recomputar `provider_stats` depois de um `sync:pass --lane=delta`
 * chama `sync:pass --lane=derived` explicitamente, na sequência.
 *
 * `pnpm --filter @spacek/api sync:pass --lane=upcoming_near`
 * `pnpm --filter @spacek/api sync:pass --lane=delta`
 * `pnpm --filter @spacek/api sync:pass --lane=derived`
 */

const logger = new Logger("sync:pass");
const VALID_LANES = [
  "upcoming_near",
  "delta",
  "reconcile",
  "dimensions",
  "derived",
] as const;
type Lane = (typeof VALID_LANES)[number];

async function main(): Promise<void> {
  const { values } = parseArgs({
    options: {
      lane: { type: "string" },
      force: { type: "boolean", default: false },
      "max-pages": { type: "string" },
    },
  });

  const lane = values.lane as string | undefined;
  const maxPages =
    values["max-pages"] === undefined
      ? undefined
      : z.coerce.number().int().min(1).max(100).parse(values["max-pages"]);
  if (maxPages !== undefined && lane !== "delta")
    throw new Error("--max-pages is only supported for delta");
  if (!lane || !VALID_LANES.includes(lane as Lane)) {
    logger.error(
      `--lane é obrigatório e precisa ser um de: ${VALID_LANES.join(", ")}`,
    );
    process.exitCode = 1;
    return;
  }

  const prisma = new PrismaService();
  await prisma.$connect();

  try {
    const rateLimiter = new RateLimiterService(prisma);
    const client = new SpaceDevsClient(new HttpTransport(), rateLimiter);
    const ingestRepository = new IngestRepository(prisma);
    const syncRunService = new SyncRunService(prisma);
    const syncCursorService = new SyncCursorService(prisma);
    const force = values.force;

    let result: unknown;

    switch (lane as Lane) {
      case "upcoming_near":
        result = await new UpcomingNearService(
          client,
          ingestRepository,
          syncRunService,
        ).run({ force });
        break;
      case "delta":
        result = await new DeltaService(
          client,
          ingestRepository,
          syncCursorService,
          syncRunService,
        ).run({ force, maxPages });
        break;
      case "reconcile":
        result = await new ReconcileService(
          client,
          ingestRepository,
          syncRunService,
          prisma,
        ).run({ force });
        break;
      case "dimensions":
        result = await new DimensionsService(
          client,
          new DimensionsRepository(prisma),
          syncRunService,
        ).run({ force });
        break;
      case "derived":
        result = await new DerivedService(
          new ProviderStatsRepository(prisma),
          syncRunService,
        ).run();
        break;
    }

    logger.log(JSON.stringify({ event: "sync_pass_finished", lane, result }));
    process.exitCode = 0;
  } catch (error) {
    logger.error(
      JSON.stringify({
        event: "sync_pass_failed",
        lane,
        error: error instanceof Error ? error.message : String(error),
      }),
    );
    process.exitCode = 1;
  } finally {
    await prisma.$disconnect();
  }
}

void main();
