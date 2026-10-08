import { afterAll, beforeEach, describe, expect, it, vi } from "vitest";
import { PrismaService } from "../prisma/prisma.service";
import { RateLimiterService } from "../spacedevs/rate-limiter.service";
import { SpaceDevsClient } from "../spacedevs/spacedevs.client";
import { loadFixture } from "../spacedevs/__fixtures__/load-fixture";
import { FixtureTransport } from "../spacedevs/transport/fixture.transport";
import { DimensionsRepository } from "./dimensions.repository";
import { DimensionsService } from "./dimensions.service";
import { SyncRunService } from "./sync-run.service";

const prisma = new PrismaService();

async function truncateAll(): Promise<void> {
  await prisma.$executeRawUnsafe(`
    TRUNCATE TABLE launches, providers, rocket_configs, pads, locations, orbits,
                   provider_stats, sync_runs, sync_cursors, api_requests
    RESTART IDENTITY CASCADE
  `);
}

/**
 * As fixtures reais são "página 0" de um dataset maior — vêm com `next`
 * real, não-nulo (o mirror tem mais páginas depois dela). Para testar "para
 * quando termina" sem precisar de uma 2ª página capturada, força `next` para
 * null aqui — é o mesmo padrão de `finalPage()` em backfill.service.spec.ts.
 */
function singlePage(fixturePath: string): unknown {
  const page = loadFixture(fixturePath) as Record<string, unknown>;
  return { ...page, next: null };
}

function buildService() {
  const transport = new FixtureTransport({
    "launcher_configurations/": [singlePage("real/launcher-configurations-page-0.json")],
    "agencies/": [singlePage("real/agencies-page-0.json")],
  });
  const rateLimiter = new RateLimiterService(prisma);
  const client = new SpaceDevsClient(transport, rateLimiter);
  return new DimensionsService(client, new DimensionsRepository(prisma), new SyncRunService(prisma));
}

beforeEach(truncateAll);
afterAll(async () => {
  await truncateAll();
  await prisma.$disconnect();
});

describe("DimensionsService — preenche os contadores que só mode=detailed traz", () => {
  it("upserta rocket configs e providers com os contadores da LL2 (BR-10)", async () => {
    const result = await service_run();
    expect(result.rocketConfigsUpserted).toBeGreaterThan(0);
    expect(result.providersUpserted).toBeGreaterThan(0);

    const anyRocket = await prisma.rocketConfig.findFirst({ where: { llTotalLaunchCount: { not: null } } });
    expect(anyRocket).not.toBeNull();
    expect(anyRocket?.maidenFlight).not.toBeNull();

    const anyProvider = await prisma.provider.findFirst({ where: { llTotalLaunchCount: { not: null } } });
    expect(anyProvider).not.toBeNull();
  });

  it("página única (next=null) -> exatamente 2 requests (1 por endpoint), não pede mais", async () => {
    const result = await service_run();
    expect(result.requestCount).toBe(2);
  });

  it("exhausts pages beyond the previously measured dataset sizes", async () => {
    function pages(fixturePath: string, totalPages: number): unknown[] {
      const page = loadFixture(fixturePath) as Record<string, unknown>;
      const results = page.results as unknown[];
      return Array.from({ length: totalPages }, (_, index) => ({
        ...page,
        results: results.slice(0, 1),
        next: index === totalPages - 1 ? null : page.next,
      }));
    }

    const transport = new FixtureTransport({
      "launcher_configurations/": pages("real/launcher-configurations-page-0.json", 7),
      "agencies/": pages("real/agencies-page-0.json", 8),
    });
    const client = new SpaceDevsClient(transport, new RateLimiterService(prisma));
    const rocketPages = vi.spyOn(client, "listLauncherConfigurations");
    const agencyPages = vi.spyOn(client, "listAgencies");
    const service = new DimensionsService(client, new DimensionsRepository(prisma), new SyncRunService(prisma));

    const result = await service.run();
    expect(result).toEqual({ rocketConfigsUpserted: 7, providersUpserted: 8, requestCount: 15 });
    expect(rocketPages).toHaveBeenLastCalledWith({ offset: 600 }, "dimensions");
    expect(agencyPages).toHaveBeenLastCalledWith({ limit: 50, offset: 350 }, "dimensions");
    expect(await prisma.syncRun.findFirstOrThrow({ where: { lane: "dimensions" } })).toMatchObject({
      status: "success",
      requestCount: 15,
      pagesFetched: 15,
      rowsUpserted: 15,
    });
  });

  async function service_run() {
    return buildService().run();
  }
});
