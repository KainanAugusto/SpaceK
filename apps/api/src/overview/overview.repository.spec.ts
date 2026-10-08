import { randomUUID } from "node:crypto";
import { afterAll, beforeEach, describe, expect, it } from "vitest";
import { PrismaService } from "../prisma/prisma.service";
import { OverviewRepository } from "./overview.repository";

const prisma = new PrismaService();
const repository = new OverviewRepository(prisma);

const now = new Date("2026-08-22T12:00:00Z");

async function truncateAll(): Promise<void> {
  await prisma.$executeRawUnsafe(`
    TRUNCATE TABLE launches, providers, pads, locations RESTART IDENTITY CASCADE
  `);
}

async function seedLaunch(input: {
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
      programNames: [],
      llLastUpdated: now,
    },
  });
}

const daysAgo = (d: number) => new Date(now.getTime() - d * 86_400_000);
const daysFromNow = (d: number) => new Date(now.getTime() + d * 86_400_000);

beforeEach(truncateAll);
afterAll(async () => {
  await truncateAll();
  await prisma.$disconnect();
});

describe("OverviewRepository.trailing12Months — BR-05/BR-12", () => {
  it("exclui lançamento futuro — o número mais fácil de errar catastroficamente", async () => {
    await seedLaunch({ net: daysAgo(30), status: "success" });
    await seedLaunch({ net: daysAgo(60), status: "failure" });
    // Futuro dentro do mesmo "ano corrente": NÃO pode entrar no trailing 12 meses.
    await seedLaunch({ net: daysFromNow(5), status: "go" });

    const result = await repository.trailing12Months(now);

    expect(result.total).toBe(2);
    expect(result.successCount).toBe(1);
    expect(result.failureCount).toBe(1);
  });

  it("exclui ATTEMPTED fora da janela rolante de 365 dias", async () => {
    await seedLaunch({ net: daysAgo(10), status: "success" });
    await seedLaunch({ net: daysAgo(400), status: "success" }); // fora da janela

    const result = await repository.trailing12Months(now);

    expect(result.total).toBe(1);
    expect(result.successCount).toBe(1);
  });

  it("nenhum ATTEMPTED na janela -> zeros explícitos, não erro", async () => {
    const result = await repository.trailing12Months(now);
    expect(result).toEqual({ total: 0, successCount: 0, failureCount: 0, partialFailureCount: 0 });
  });
});
