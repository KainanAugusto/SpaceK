#!/usr/bin/env -S pnpm exec tsx
import "reflect-metadata";
import { parseArgs } from "node:util";
import { Logger } from "@nestjs/common";
import { PrismaService } from "../../prisma/prisma.service";
import { loadFixture } from "../../spacedevs/__fixtures__/load-fixture";
import { RateLimiterService } from "../../spacedevs/rate-limiter.service";
import { SpaceDevsClient } from "../../spacedevs/spacedevs.client";
import { FixtureTransport } from "../../spacedevs/transport/fixture.transport";
import { HttpTransport } from "../../spacedevs/transport/http.transport";
import type { SpaceDevsTransport } from "../../spacedevs/transport/transport.interface";
import { BackfillService } from "../backfill.service";
import { BACKFILL_PAGE_LIMIT } from "../sync.constants";
import { IngestRepository } from "../ingest.repository";
import { SyncCursorService } from "../sync-cursor.service";
import { SyncRunService } from "../sync-run.service";

/**
 * Script standalone, fora do contexto do Nest — mesmo padrão de
 * `import-catalog.ts` do dependency-intelligence. Composição manual porque
 * nada aqui precisa de HTTP nem de DI: é uma corrida, uma vez, e sai.
 *
 * `pnpm --filter @spacek/api sync:backfill --from-fixtures`  dev, 0 requests
 * `pnpm --filter @spacek/api sync:backfill --window=1 --max-pages=2`  sonda
 * `pnpm --filter @spacek/api sync:backfill`  real, retomável, ~93 requests
 */

const logger = new Logger("sync:backfill");

/**
 * 3 páginas reais capturadas do mirror + `provider-null` como página final
 * (tem `next: null` — é o que fecha o laço). `--from-fixtures` nunca toca a
 * rede; ver docs/05-pipeline-de-dados.md.
 */
function buildFixtureTransport(): FixtureTransport {
  return new FixtureTransport({
    "launches/": [
      loadFixture("real/launches-page-0.json"),
      loadFixture("real/launches-page-1.json"),
      loadFixture("real/launches-page-2.json"),
      loadFixture("adversarial/provider-null.json"),
    ],
  });
}

async function main(): Promise<void> {
  const { values } = parseArgs({
    options: {
      "from-fixtures": { type: "boolean", default: false },
      window: { type: "string" },
      "max-pages": { type: "string" },
      force: { type: "boolean", default: false },
    },
  });

  const prisma = new PrismaService();
  await prisma.$connect();

  try {
    const transport: SpaceDevsTransport = values["from-fixtures"]
      ? buildFixtureTransport()
      : new HttpTransport();

    const rateLimiter = new RateLimiterService(prisma);
    const client = new SpaceDevsClient(transport, rateLimiter);
    const backfill = new BackfillService(
      client,
      new IngestRepository(prisma),
      new SyncCursorService(prisma),
      new SyncRunService(prisma),
    );

    const startOffset =
      values.window !== undefined ? (Number(values.window) - 1) * BACKFILL_PAGE_LIMIT : undefined;
    const maxPages = values["max-pages"] !== undefined ? Number(values["max-pages"]) : undefined;

    logger.log(
      JSON.stringify({
        event: "backfill_starting",
        source: transport.source,
        startOffset,
        maxPages,
        force: values.force,
      }),
    );

    const result = await backfill.run({ startOffset, maxPages, force: values.force });

    logger.log(JSON.stringify({ event: "backfill_finished", ...result }));
    process.exitCode = 0;
  } catch (error) {
    logger.error(
      JSON.stringify({ event: "backfill_failed", error: error instanceof Error ? error.message : String(error) }),
    );
    process.exitCode = 1;
  } finally {
    await prisma.$disconnect();
  }
}

void main();
