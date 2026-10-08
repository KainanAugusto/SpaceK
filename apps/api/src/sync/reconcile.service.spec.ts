import { randomUUID } from "node:crypto";
import { afterAll, beforeEach, describe, expect, it } from "vitest";
import { PrismaService } from "../prisma/prisma.service";
import { RateLimiterService } from "../spacedevs/rate-limiter.service";
import { SpaceDevsClient } from "../spacedevs/spacedevs.client";
import { loadFixture } from "../spacedevs/__fixtures__/load-fixture";
import { FixtureTransport } from "../spacedevs/transport/fixture.transport";
import { IngestRepository } from "./ingest.repository";
import { ReconcileService } from "./reconcile.service";
import { SyncRunService } from "./sync-run.service";

const prisma = new PrismaService();
const now = new Date("2026-08-21T12:00:00Z");

async function truncateAll(): Promise<void> {
  await prisma.$executeRawUnsafe(`
    TRUNCATE TABLE launches, providers, rocket_configs, pads, locations, orbits,
                   provider_stats, sync_runs, sync_cursors, api_requests, integrity_probes
    RESTART IDENTITY CASCADE
  `);
}

function probePage(count: number): unknown {
  return { count, next: null, previous: null, results: [] };
}

function yearRescanPage(): unknown {
  const base = loadFixture("real/launches-page-0.json") as { results: unknown[] };
  const template = base.results[0] as Record<string, unknown>;
  return {
    count: 1,
    next: null,
    previous: null,
    results: [{ ...template, id: randomUUID(), slug: "revarredura" }],
  };
}

function buildService(probeCount: number) {
  const transport = new FixtureTransport({
    "launches/": [probePage(probeCount), yearRescanPage()],
  });
  const rateLimiter = new RateLimiterService(prisma);
  const client = new SpaceDevsClient(transport, rateLimiter);
  return new ReconcileService(client, new IngestRepository(prisma), new SyncRunService(prisma), prisma);
}

beforeEach(truncateAll);
afterAll(async () => {
  await truncateAll();
  await prisma.$disconnect();
});

describe("ReconcileService — sonda de integridade + revarredura do ano corrente", () => {
  it("drift=0 quando remoto e local coincidem", async () => {
    // 0 local (banco vazio) vs remoto=1 -> a revarredura grava 1, mas o
    // drift é calculado ANTES da revarredura (contagem local no momento da sonda).
    const result = await buildService(0).run({}, now);
    expect(result.remoteCount).toBe(0);
    expect(result.localCount).toBe(0);
    expect(result.drift).toBe(0);
  });

  it("drift != 0 é detectado e persistido em integrity_probes", async () => {
    const result = await buildService(500).run({}, now);
    expect(result.drift).toBe(500); // 500 remoto - 0 local

    const probe = await prisma.integrityProbe.findUnique({ where: { id: 1 } });
    expect(probe?.remoteCount).toBe(500);
    expect(probe?.drift).toBe(500);
  });

  it("a revarredura do ano corrente grava lançamentos via upsert normal", async () => {
    await buildService(0).run({}, now);
    const launch = await prisma.launch.findUnique({ where: { slug: "revarredura" } });
    expect(launch).not.toBeNull();
  });

  it("SyncRun termina success e o requestCount reflete sonda + páginas de revarredura", async () => {
    const result = await buildService(0).run({}, now);
    expect(result.requestCount).toBe(2); // 1 sonda + 1 página de revarredura (next=null)

    const run = await prisma.syncRun.findFirst({ where: { lane: "reconcile" } });
    expect(run?.status).toBe("success");
  });
});
