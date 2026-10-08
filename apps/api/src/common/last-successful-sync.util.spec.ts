import { randomUUID } from "node:crypto";
import { afterAll, beforeEach, describe, expect, it } from "vitest";
import { PrismaService } from "../prisma/prisma.service";
import { getLastSuccessfulUpsertAt } from "./last-successful-sync.util";

const prisma = new PrismaService();

async function truncateAll(): Promise<void> {
  await prisma.$executeRawUnsafe(`
    TRUNCATE TABLE launches, providers, rocket_configs, pads, locations, orbits,
                   provider_stats, sync_runs, sync_cursors, api_requests
    RESTART IDENTITY CASCADE
  `);
}

beforeEach(truncateAll);
afterAll(async () => {
  await truncateAll();
  await prisma.$disconnect();
});

describe("getLastSuccessfulUpsertAt — reflete o DADO, não o status do SyncRun", () => {
  it("banco vazio -> null", async () => {
    expect(await getLastSuccessfulUpsertAt(prisma)).toBeNull();
  });

  it(
    "um lançamento gravado por um SyncRun ainda EM ANDAMENTO (status=running) já conta como " +
      "frescor — achado real: o backfill leva ~6h com pausas, e o SyncRun só vira success no " +
      "final. Esperar isso faria staleness=critical a hora inteira mesmo com dado sendo escrito.",
    async () => {
      const run = await prisma.syncRun.create({ data: { lane: "backfill", status: "running" } });

      await prisma.launch.create({
        data: {
          externalId: randomUUID(),
          slug: "em-andamento",
          name: "Gravado durante corrida ainda ativa",
          net: new Date("2026-01-01"),
          netPrecision: "second",
          status: "success",
          programNames: [],
          llLastUpdated: new Date(),
        },
      });

      const result = await getLastSuccessfulUpsertAt(prisma);
      expect(result).not.toBeNull();

      // Confirma a premissa do teste: o SyncRun realmente segue "running".
      const stillRunning = await prisma.syncRun.findUnique({ where: { id: run.id } });
      expect(stillRunning?.status).toBe("running");
    },
  );

  it("reflete o updated_at mais recente entre várias linhas", async () => {
    await prisma.launch.create({
      data: {
        externalId: randomUUID(), slug: "mais-antigo", name: "A",
        net: new Date("2026-01-01"), netPrecision: "second", status: "success",
        programNames: [], llLastUpdated: new Date(),
      },
    });
    await new Promise((resolve) => setTimeout(resolve, 10));
    const second = await prisma.launch.create({
      data: {
        externalId: randomUUID(), slug: "mais-recente", name: "B",
        net: new Date("2026-01-02"), netPrecision: "second", status: "success",
        programNames: [], llLastUpdated: new Date(),
      },
    });

    const result = await getLastSuccessfulUpsertAt(prisma);
    expect(result?.getTime()).toBe(second.updatedAt.getTime());
  });
});
