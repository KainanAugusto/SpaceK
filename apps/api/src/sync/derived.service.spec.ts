import { randomUUID } from "node:crypto";
import { afterAll, beforeEach, describe, expect, it } from "vitest";
import { PrismaService } from "../prisma/prisma.service";
import { ProviderStatsRepository } from "../providers/provider-stats.repository";
import { DerivedService } from "./derived.service";
import { SyncRunService } from "./sync-run.service";

const prisma = new PrismaService();
const repository = new ProviderStatsRepository(prisma);
const syncRunService = new SyncRunService(prisma);
const service = new DerivedService(repository, syncRunService);

const now = new Date("2026-08-21T12:00:00Z");

async function truncateAll(): Promise<void> {
  await prisma.$executeRawUnsafe(`
    TRUNCATE TABLE launches, providers, rocket_configs, pads, locations, orbits,
                   provider_stats, sync_runs, sync_cursors, api_requests
    RESTART IDENTITY CASCADE
  `);
}

async function seedProvider(id: number, name: string): Promise<void> {
  await prisma.provider.create({ data: { id, slug: `${name}-${id}`, name } });
}

async function seedLaunch(input: {
  providerId: number;
  net: Date;
  status: "go" | "tbd" | "success" | "failure" | "partial_failure" | "in_flight";
}): Promise<void> {
  await prisma.launch.create({
    data: {
      externalId: randomUUID(),
      slug: randomUUID(),
      name: "seed",
      net: input.net,
      netPrecision: "second",
      status: input.status,
      providerId: input.providerId,
      programNames: [],
      llLastUpdated: now,
    },
  });
}

const daysAgo = (d: number) => new Date(now.getTime() - d * 86_400_000);

beforeEach(truncateAll);
afterAll(async () => {
  await truncateAll();
  await prisma.$disconnect();
});

describe("DerivedService — recomputação completa de provider_stats", () => {
  it("operador grande (n>=10) recebe reliability suavizado, dentro do piso", async () => {
    await seedProvider(1, "grande");
    // 9 sucessos + 1 falha, todos dentro da janela de 10 anos.
    for (let i = 0; i < 9; i++) {
      await seedLaunch({ providerId: 1, net: daysAgo(30 + i), status: "success" });
    }
    await seedLaunch({ providerId: 1, net: daysAgo(40), status: "failure" });

    const result = await service.run(now);
    expect(result.providersUpdated).toBe(1);

    const stats = await prisma.providerStats.findUnique({ where: { providerId: 1 } });
    expect(stats?.decidedTotal).toBe(10);
    expect(stats?.successCount).toBe(9);
    expect(stats?.reliability).not.toBeNull();
    expect(stats?.successRateRaw).toBe(90.0);
  });

  it("operador com n<10 concluídos -> reliability NULL, nunca 0 nem 100", async () => {
    await seedProvider(2, "pequeno");
    await seedLaunch({ providerId: 2, net: daysAgo(10), status: "success" });
    await seedLaunch({ providerId: 2, net: daysAgo(20), status: "success" });
    await seedLaunch({ providerId: 2, net: daysAgo(30), status: "success" });

    await service.run(now);

    const stats = await prisma.providerStats.findUnique({ where: { providerId: 2 } });
    expect(stats?.decidedTotal).toBe(3);
    expect(stats?.reliability).toBeNull();
    // O cru continua disponível como evidência, mesmo sem reliability.
    expect(stats?.successRateRaw).toBe(100);
  });

  it("lançamento futuro (pending) nunca soma em decidedTotal nem attemptedTotal", async () => {
    await seedProvider(3, "com-futuro");
    for (let i = 0; i < 10; i++) {
      await seedLaunch({ providerId: 3, net: daysAgo(10 + i), status: "success" });
    }
    await seedLaunch({ providerId: 3, net: new Date(now.getTime() + 86_400_000), status: "tbd" });

    await service.run(now);

    const stats = await prisma.providerStats.findUnique({ where: { providerId: 3 } });
    expect(stats?.decidedTotal).toBe(10);
    expect(stats?.attemptedTotal).toBe(10);
    expect(stats?.pendingCount).toBe(1);
  });

  it("operador fora da janela de 10 anos (BR-07) fica de fora do provider_stats", async () => {
    await seedProvider(4, "so-historico");
    await seedLaunch({ providerId: 4, net: daysAgo(365 * 15), status: "success" }); // 15 anos atrás

    await service.run(now);

    const stats = await prisma.providerStats.findUnique({ where: { providerId: 4 } });
    expect(stats).toBeNull();
  });

  it("activityState: active/dormant/historical corretos a partir do ALL-TIME último lançamento", async () => {
    await seedProvider(5, "ativo");
    await seedLaunch({ providerId: 5, net: daysAgo(10), status: "success" });

    await seedProvider(6, "dormant");
    for (let i = 0; i < 10; i++) {
      await seedLaunch({ providerId: 6, net: daysAgo(500 + i), status: "success" });
    }

    await service.run(now);

    const active = await prisma.providerStats.findUnique({ where: { providerId: 5 } });
    const dormant = await prisma.providerStats.findUnique({ where: { providerId: 6 } });

    expect(active?.activityState).toBe("active");
    expect(dormant?.activityState).toBe("dormant");
    expect(dormant?.cadence).toBeNull(); // BR-06: só active tem cadence
  });

  it("momentum null quando a base (P365) está abaixo do piso de 6", async () => {
    await seedProvider(7, "poucos-lancamentos");
    for (let i = 0; i < 10; i++) {
      await seedLaunch({ providerId: 7, net: daysAgo(10 + i), status: "success" });
    }
    // apenas 2 lançamentos na janela anterior (365-730 dias atrás) — abaixo do piso de 6
    await seedLaunch({ providerId: 7, net: daysAgo(400), status: "success" });
    await seedLaunch({ providerId: 7, net: daysAgo(410), status: "success" });

    await service.run(now);

    const stats = await prisma.providerStats.findUnique({ where: { providerId: 7 } });
    expect(stats?.momentum).toBeNull();
  });

  it("C (reliabilityC) é o mesmo para todos os operadores na mesma corrida — é global, não por operador", async () => {
    await seedProvider(8, "a");
    await seedProvider(9, "b");
    for (let i = 0; i < 10; i++) {
      await seedLaunch({ providerId: 8, net: daysAgo(10 + i), status: "success" });
      await seedLaunch({ providerId: 9, net: daysAgo(10 + i), status: i === 0 ? "failure" : "success" });
    }

    await service.run(now);

    const a = await prisma.providerStats.findUnique({ where: { providerId: 8 } });
    const b = await prisma.providerStats.findUnique({ where: { providerId: 9 } });

    expect(a?.reliabilityC).toBe(b?.reliabilityC);
    expect(a?.reliabilityM).toBe(b?.reliabilityM);
  });

  it("rodar de novo depois de um operador sair da janela remove a linha antiga (nunca fica fantasma)", async () => {
    await seedProvider(10, "temporario");
    await seedLaunch({ providerId: 10, net: daysAgo(30), status: "success" });
    await service.run(now);
    expect(await prisma.providerStats.findUnique({ where: { providerId: 10 } })).not.toBeNull();

    // Simula o tempo passando 11 anos: agora esse lançamento saiu da janela de 10 anos.
    const muchLater = new Date(now.getTime() + 365 * 11 * 86_400_000);
    await service.run(muchLater);

    expect(await prisma.providerStats.findUnique({ where: { providerId: 10 } })).toBeNull();
  });

  it("SyncRun da lane derived termina success e custa 0 requests (BR-13)", async () => {
    await seedProvider(11, "x");
    await seedLaunch({ providerId: 11, net: daysAgo(10), status: "success" });

    await service.run(now);

    const run = await prisma.syncRun.findFirst({ where: { lane: "derived" }, orderBy: { startedAt: "desc" } });
    expect(run?.status).toBe("success");
    expect(run?.requestCount).toBe(0);
  });
});
