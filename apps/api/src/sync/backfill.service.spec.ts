import { randomUUID } from "node:crypto";
import { afterAll, beforeEach, describe, expect, it } from "vitest";
import { PrismaService } from "../prisma/prisma.service";
import { RateLimiterService } from "../spacedevs/rate-limiter.service";
import { SpaceDevsClient } from "../spacedevs/spacedevs.client";
import { loadFixture } from "../spacedevs/__fixtures__/load-fixture";
import { FixtureTransport } from "../spacedevs/transport/fixture.transport";
import { BackfillService } from "./backfill.service";
import { IngestRepository } from "./ingest.repository";
import { SyncCursorService } from "./sync-cursor.service";
import { SyncRunService } from "./sync-run.service";

/**
 * Integração contra o Postgres local de dev (docker compose). Prova as duas
 * propriedades que docs/07-roadmap.md exige "por teste, não por esperança":
 * idempotência e retomada. `maxPages` simula "o processo morreu" de forma
 * determinística — o mecanismo testado é o cursor persistido + upsert
 * idempotente, que é exatamente o que garante a retomada real; matar um
 * subprocesso de verdade com SIGKILL não exercitaria nada que este código
 * não já controle.
 */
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
  const ingestRepository = new IngestRepository(prisma);
  const syncCursorService = new SyncCursorService(prisma);
  const syncRunService = new SyncRunService(prisma);
  return new BackfillService(client, ingestRepository, syncCursorService, syncRunService);
}

/** Página final sintética — nenhuma captura real do mirror tem `next: null`. */
function finalPage(): unknown {
  const base = loadFixture("real/launches-page-0.json") as { results: unknown[] };
  const template = base.results[0] as Record<string, unknown>;
  const single = { ...template, id: randomUUID(), slug: "final-page-launch" };
  return { count: 1, next: null, previous: null, results: [single] };
}

beforeEach(truncateAll);
afterAll(async () => {
  await truncateAll();
  await prisma.$disconnect();
});

describe("BackfillService — retomada e idempotência (docs/07, Fase 2)", () => {
  it("roda até completar quando a página final tem next=null", async () => {
    const page0 = loadFixture("real/launches-page-0.json");
    const service = buildService([page0, finalPage()]);

    const result = await service.run();

    expect(result.completed).toBe(true);
    expect(result.pagesFetched).toBe(2);

    const launchCount = await prisma.launch.count();
    expect(launchCount).toBe(101); // 100 da page0 + 1 da página final

    const run = await prisma.syncRun.findFirst({ where: { lane: "backfill" } });
    expect(run?.status).toBe("success");

    const cursor = await prisma.syncCursor.findUnique({ where: { lane: "backfill" } });
    expect(cursor?.completedAt).not.toBeNull();
  });

  it("matar no meio (maxPages=1) e retomar não perde nem duplica linha", async () => {
    const page0 = loadFixture("real/launches-page-0.json");
    const page1 = finalPage();

    // "Morre" depois da página 1 — simula o processo caindo aqui.
    const firstRun = await buildService([page0, page1]).run({ maxPages: 1 });
    expect(firstRun.completed).toBe(false);
    expect(firstRun.pagesFetched).toBe(1);

    const afterFirstRun = await prisma.launch.count();
    expect(afterFirstRun).toBe(100);

    const cursorAfterFirst = await prisma.syncCursor.findUnique({ where: { lane: "backfill" } });
    expect(cursorAfterFirst?.nextOffset).toBe(100); // maxPages:1 -> só a page0
    expect(cursorAfterFirst?.completedAt).toBeNull();

    const firstSyncRun = await prisma.syncRun.findFirst({ where: { lane: "backfill" } });
    expect(firstSyncRun?.status).toBe("partial");

    // "Reinicia": nova instância do serviço, MESMO banco. Só tem a página 2
    // na fixture — se retomasse do offset 0, o FixtureTransport lançaria
    // "esgotadas" ao tentar servir uma 2ª página que não existe.
    const secondRun = await buildService([finalPage()]).run();

    expect(secondRun.completed).toBe(true);
    expect(secondRun.pagesFetched).toBe(1); // só buscou a página que faltava

    const totalAfterResume = await prisma.launch.count();
    expect(totalAfterResume).toBe(101); // nem perdeu, nem duplicou

    const cursorAfterResume = await prisma.syncCursor.findUnique({ where: { lane: "backfill" } });
    expect(cursorAfterResume?.completedAt).not.toBeNull();
  });

  it("rodar a MESMA página duas vezes não muda a contagem de linha (idempotência)", async () => {
    const page0 = loadFixture("real/launches-page-0.json");

    await buildService([page0]).run({ maxPages: 1 });
    const afterFirst = await prisma.launch.count();
    const providersAfterFirst = await prisma.provider.count();

    // Reposiciona o cursor de volta para 0 e roda a MESMA página outra vez.
    await buildService([page0]).run({ maxPages: 1, startOffset: 0 });
    const afterSecond = await prisma.launch.count();
    const providersAfterSecond = await prisma.provider.count();

    expect(afterSecond).toBe(afterFirst);
    expect(providersAfterSecond).toBe(providersAfterFirst);
  });

  it("uma lane já 'running' recusa nova corrida, a menos que force=true", async () => {
    await prisma.syncRun.create({ data: { lane: "backfill", status: "running" } });

    const service = buildService([finalPage()]);
    await expect(service.run()).rejects.toThrow(/já tem um SyncRun em execução/);

    const forced = await service.run({ force: true });
    expect(forced.completed).toBe(true);

    const runs = await prisma.syncRun.findMany({ where: { lane: "backfill" } });
    const takenOver = runs.find((r) => r.error?.includes("Takeover forçado"));
    expect(takenOver?.status).toBe("failed");
  });

  it("rodar de novo DEPOIS de completo é no-op — não reaproveita offset persistido às cegas", async () => {
    // Bug real, achado usando a CLI manualmente: sem esta guarda, uma 2ª
    // chamada depois de completedAt lia nextOffset=400 do cursor e pedia
    // mais 4 páginas da MESMA fixture pequena, avançando o cursor para 800
    // sem relação nenhuma com o que de fato foi buscado. Em produção real
    // isso gastaria requests pedindo offsets que já foram cobertos.
    const page0 = loadFixture("real/launches-page-0.json");
    const first = await buildService([page0, finalPage()]).run();
    expect(first.completed).toBe(true);

    const cursorAfterFirst = await prisma.syncCursor.findUnique({ where: { lane: "backfill" } });
    expect(cursorAfterFirst?.nextOffset).toBe(200); // 100 (page0) + 100 (finalPage, mesmo limite de página)

    // Segunda chamada, SEM --window: uma fixture vazia bastaria, porque o
    // serviço não deveria nem tentar buscar página nenhuma.
    const second = await buildService([]).run();

    expect(second).toEqual({ completed: true, pagesFetched: 0, rowsUpserted: 0 });

    const cursorAfterSecond = await prisma.syncCursor.findUnique({ where: { lane: "backfill" } });
    expect(cursorAfterSecond?.nextOffset).toBe(200); // inalterado

    const runs = await prisma.syncRun.findMany({ where: { lane: "backfill" } });
    expect(runs).toHaveLength(1); // a 2ª chamada não cria SyncRun novo — é no-op
  });

  it("--window=N reposiciona o cursor antes de rodar (sonda manual de produção)", async () => {
    const service = buildService([finalPage()]);
    const result = await service.run({ startOffset: 300, maxPages: 1 });

    // O que importa aqui é o PONTO DE PARTIDA, não o resultado da busca —
    // finalPage() tem next=null de propósito (ver helper acima), então a
    // corrida completa nesta única página. O que a asserção prova é que o
    // cursor partiu de 300 (--window), não de 0.
    expect(result.completed).toBe(true);
    expect(result.pagesFetched).toBe(1);

    const cursor = await prisma.syncCursor.findUnique({ where: { lane: "backfill" } });
    expect(cursor?.nextOffset).toBe(400); // 300 + 100 (limite da página)
    expect(cursor?.windowIndex).toBe(4);
    expect(cursor?.completedAt).not.toBeNull();
  });
});
