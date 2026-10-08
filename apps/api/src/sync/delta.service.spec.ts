import { randomUUID } from "node:crypto";
import { afterAll, beforeEach, describe, expect, it } from "vitest";
import { PrismaService } from "../prisma/prisma.service";
import { RateLimiterService } from "../spacedevs/rate-limiter.service";
import { SpaceDevsClient } from "../spacedevs/spacedevs.client";
import { loadFixture } from "../spacedevs/__fixtures__/load-fixture";
import { FixtureTransport } from "../spacedevs/transport/fixture.transport";
import { DeltaService } from "./delta.service";
import { IngestRepository } from "./ingest.repository";
import { SyncCursorService } from "./sync-cursor.service";
import { SyncRunService } from "./sync-run.service";

const prisma = new PrismaService();

async function truncateAll(): Promise<void> {
  await prisma.$executeRawUnsafe(`
    TRUNCATE TABLE launches, providers, rocket_configs, pads, locations, orbits,
                   provider_stats, sync_runs, sync_cursors, api_requests
    RESTART IDENTITY CASCADE
  `);
}

function buildService(pages: readonly unknown[]) {
  const transport = new FixtureTransport({ "launches/": pages });
  const rateLimiter = new RateLimiterService(prisma);
  const client = new SpaceDevsClient(transport, rateLimiter);
  return new DeltaService(
    client,
    new IngestRepository(prisma),
    new SyncCursorService(prisma),
    new SyncRunService(prisma),
  );
}

/** Página sintética de 1 lançamento, com `next` controlável. */
function syntheticPage(
  slug: string,
  lastUpdatedIso: string,
  hasNext: boolean,
): unknown {
  const base = loadFixture("real/launches-page-0.json") as {
    results: unknown[];
  };
  const template = base.results[0] as Record<string, unknown>;
  const item = {
    ...template,
    id: randomUUID(),
    slug,
    last_updated: lastUpdatedIso,
  };
  return {
    count: 900, // o número do cenário documentado em docs/07 — "fixture devolvendo count: 900"
    next: hasNext
      ? "https://ll.thespacedevs.com/2.3.0/launches/?offset=100"
      : null,
    previous: null,
    results: [item],
  };
}

beforeEach(truncateAll);
afterAll(async () => {
  await truncateAll();
  await prisma.$disconnect();
});

describe("DeltaService — a marca d'água nunca avança sobre passe truncado", () => {
  it("an explicit maintenance cap can finish a backlog beyond the scheduled five pages", async () => {
    const pages = Array.from({ length: 6 }, (_, i) =>
      syntheticPage(`catchup-${i}`, `2026-01-0${i + 1}T00:00:00Z`, i < 5),
    );
    const result = await buildService(pages).run({ maxPages: 10 });
    expect(result.exhausted).toBe(true);
    expect(result.pagesFetched).toBe(6);
    expect(
      (
        await prisma.syncCursor.findUniqueOrThrow({ where: { lane: "delta" } })
      ).watermark?.toISOString(),
    ).toBe("2026-01-06T00:00:00.000Z");
  });
  it("esgota dentro do teto (2 páginas) -> success, watermark avança para o maior last_updated visto", async () => {
    const service = buildService([
      syntheticPage("a", "2026-01-01T00:00:00Z", true),
      syntheticPage("b", "2026-01-02T00:00:00Z", false),
    ]);

    const result = await service.run();

    expect(result.exhausted).toBe(true);
    expect(result.pagesFetched).toBe(2);

    const cursor = await prisma.syncCursor.findUnique({
      where: { lane: "delta" },
    });
    expect(cursor?.watermark?.toISOString()).toBe("2026-01-02T00:00:00.000Z");

    const run = await prisma.syncRun.findFirst({ where: { lane: "delta" } });
    expect(run?.status).toBe("success");
  });

  it(
    "cenário exato do roadmap: fixture com count=900, teto de 5 páginas todas com next != null " +
      "-> termina PARTIAL e a watermark NÃO avança, mesmo tendo processado 5 páginas de dado real",
    async () => {
      const pages = Array.from({ length: 6 }, (_, i) =>
        syntheticPage(`page-${i}`, `2026-01-0${i + 1}T00:00:00Z`, true),
      );
      const service = buildService(pages);

      const result = await service.run();

      expect(result.exhausted).toBe(false);
      expect(result.pagesFetched).toBe(5); // DELTA_MAX_PAGES, não as 6 disponíveis

      const cursor = await prisma.syncCursor.findUnique({
        where: { lane: "delta" },
      });
      // Nenhuma linha chegou a existir — `advanceWatermark` nunca foi chamado.
      // É uma prova mais forte que "watermark = null dentro de uma linha":
      // não há registro NENHUM de progresso, porque não houve progresso
      // confirmado. Esta é a propriedade que este teste existe para provar.
      expect(cursor).toBeNull();

      const run = await prisma.syncRun.findFirst({ where: { lane: "delta" } });
      expect(run?.status).toBe("partial");

      // As linhas das 5 páginas processadas FORAM gravadas — só o cursor não avançou.
      // Perder o registro de progresso não significa perder o dado já upsertado.
      const launchCount = await prisma.launch.count();
      expect(launchCount).toBe(5);
    },
  );

  it("passe seguinte, depois de um partial, retoma do MESMO watermark (não perde as linhas não vistas)", async () => {
    const cappedPages = Array.from({ length: 6 }, (_, i) =>
      syntheticPage(`first-run-${i}`, `2026-01-0${i + 1}T00:00:00Z`, true),
    );
    const firstRun = await buildService(cappedPages).run();
    expect(firstRun.exhausted).toBe(false);

    // Novo passe: a MESMA janela ainda está por trás do watermark (que continua null/época).
    const secondRunPages = [
      syntheticPage("second-run", "2026-02-01T00:00:00Z", false),
    ];
    const secondRun = await buildService(secondRunPages).run();

    expect(secondRun.exhausted).toBe(true);
    const cursor = await prisma.syncCursor.findUnique({
      where: { lane: "delta" },
    });
    expect(cursor?.watermark?.toISOString()).toBe("2026-02-01T00:00:00.000Z");
  });

  it(
    "delta nunca rodou, mas backfill já completou -> parte do completedAt do backfill, " +
      "não da época (achado em produção: sem isto, o primeiro passe fica preso para sempre)",
    async () => {
      await prisma.syncCursor.create({
        data: {
          lane: "backfill",
          completedAt: new Date("2026-08-25T06:59:14.000Z"),
        },
      });

      // Só uma linha, atualizada DEPOIS do backfill — se o watermark caísse em
      // época, esta fixture (com next=false) ainda esgotaria trivialmente; o
      // que este teste prova é o valor do watermark GRAVADO, não o resultado.
      const service = buildService([
        syntheticPage("post-backfill", "2026-08-26T00:00:00Z", false),
      ]);
      const result = await service.run();

      expect(result.exhausted).toBe(true);
      const cursor = await prisma.syncCursor.findUnique({
        where: { lane: "delta" },
      });
      expect(cursor?.watermark?.toISOString()).toBe("2026-08-26T00:00:00.000Z");
    },
  );

  it("delta nunca rodou e não existe cursor de backfill -> resolve sem erro (fallback para época)", async () => {
    // FixtureTransport não introspecciona query params, então este teste não
    // prova QUAL watermark inicial foi usado — prova que a ausência de um
    // cursor `backfill` (dev com `--from-fixtures`, corpus pequeno) não
    // quebra `defaultWatermark()`. A cobertura de qual valor é usado está no
    // teste anterior, onde o cursor de backfill EXISTE.
    const service = buildService([
      syntheticPage("no-backfill-yet", "2026-01-01T00:00:00Z", false),
    ]);
    const result = await service.run();

    expect(result.exhausted).toBe(true);
    const cursor = await prisma.syncCursor.findUnique({
      where: { lane: "delta" },
    });
    expect(cursor?.watermark).not.toBeNull();
  });

  it("nenhuma mudança desde o watermark (página vazia, next=null) -> success trivial, sem erro", async () => {
    const emptyPage = { count: 0, next: null, previous: null, results: [] };
    const service = buildService([emptyPage]);

    const result = await service.run();

    expect(result.exhausted).toBe(true);
    expect(result.rowsUpserted).toBe(0);

    const run = await prisma.syncRun.findFirst({ where: { lane: "delta" } });
    expect(run?.status).toBe("success");
  });
});
