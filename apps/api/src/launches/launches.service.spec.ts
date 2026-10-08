import { randomUUID } from "node:crypto";
import { afterAll, beforeEach, describe, expect, it } from "vitest";
import { PrismaService } from "../prisma/prisma.service";
import { LaunchesRepository } from "./launches.repository";
import { LaunchesService } from "./launches.service";

const prisma = new PrismaService();
const repository = new LaunchesRepository(prisma);
const service = new LaunchesService(repository, prisma);

const now = new Date("2026-08-21T12:00:00Z");

async function truncateAll(): Promise<void> {
  await prisma.$executeRawUnsafe(`
    TRUNCATE TABLE launches, providers, rocket_configs, pads, locations, orbits,
                   provider_stats, sync_runs, sync_cursors, api_requests
    RESTART IDENTITY CASCADE
  `);
}

interface SeedLaunch {
  slug: string;
  name: string;
  net: Date;
  netPrecision:
    | "second" | "minute" | "hour" | "day" | "month"
    | "quarter_1" | "quarter_2" | "quarter_3" | "quarter_4"
    | "half_1" | "half_2" | "year" | "unknown";
  status: "go" | "tbd" | "tbc" | "hold" | "in_flight" | "success" | "failure" | "partial_failure";
  orbitId?: number | null;
}

async function seedLaunches(rows: SeedLaunch[]): Promise<void> {
  for (const row of rows) {
    await prisma.launch.create({
      data: {
        externalId: randomUUID(),
        slug: row.slug,
        name: row.name,
        net: row.net,
        netPrecision: row.netPrecision,
        status: row.status,
        orbitId: row.orbitId ?? null,
        programNames: [],
        llLastUpdated: now,
      },
    });
  }
}

beforeEach(truncateAll);
afterAll(async () => {
  await truncateAll();
  await prisma.$disconnect();
});

describe("LaunchesService.list — filtros e validação", () => {
  it("year + from juntos -> CONFLICTING_FILTERS, não VALIDATION_FAILED genérico", async () => {
    await expect(
      service.list({ year: 2020, from: new Date("2020-01-01"), sort: "-net", page: 1, pageSize: 25 }, now),
    ).rejects.toMatchObject({ code: "CONFLICTING_FILTERS" });
  });

  it("year fora de 1957..ano+5 -> YEAR_OUT_OF_RANGE", async () => {
    await expect(
      service.list({ year: 1900, sort: "-net", page: 1, pageSize: 25 }, now),
    ).rejects.toMatchObject({ code: "YEAR_OUT_OF_RANGE" });

    await expect(
      service.list({ year: 2099, sort: "-net", page: 1, pageSize: 25 }, now),
    ).rejects.toMatchObject({ code: "YEAR_OUT_OF_RANGE" });
  });

  it("year no limite (ano atual + 5) é aceito, não lança", async () => {
    await expect(
      service.list({ year: now.getUTCFullYear() + 5, sort: "-net", page: 1, pageSize: 25 }, now),
    ).resolves.toBeDefined();
  });

  it("orbitId=none seleciona a fatia de órbita desconhecida (launches sem orbit_id)", async () => {
    const orbit = await prisma.orbit.create({ data: { id: 1, name: "Low Earth Orbit", abbrev: "LEO" } });
    await seedLaunches([
      {
        slug: "com-orbita",
        name: "Com Órbita",
        net: new Date("2026-01-01"),
        netPrecision: "second",
        status: "success",
        orbitId: orbit.id,
      },
      { slug: "sem-orbita", name: "Sem Órbita", net: new Date("2026-01-02"), netPrecision: "second", status: "success" },
    ]);

    const result = await service.list({ orbitId: "none", sort: "-net", page: 1, pageSize: 25 }, now);
    expect(result.items).toHaveLength(1);
    expect(result.items[0]?.slug).toBe("sem-orbita");
    expect(result.items[0]?.orbit).toBeNull();
  });

  it('lançamento com netPrecision "year" devolve countdownMode "window", nunca "exact"', async () => {
    await seedLaunches([
      { slug: "so-o-ano", name: "Lançamento distante", net: new Date("2028-01-01"), netPrecision: "year", status: "tbd" },
    ]);

    const result = await service.list({ sort: "-net", page: 1, pageSize: 25 }, now);
    expect(result.items[0]?.countdownMode).toBe("window");
    expect(result.items[0]?.countdownMode).not.toBe("exact");
  });

  it('"M" (mês) devolve countdownMode "window" — nunca confundir com "MIN" (minuto/exact)', async () => {
    await seedLaunches([
      { slug: "mes-que-vem", name: "Mês que vem", net: new Date("2026-09-15"), netPrecision: "month", status: "tbd" },
    ]);
    const result = await service.list({ sort: "-net", page: 1, pageSize: 25 }, now);
    expect(result.items[0]?.countdownMode).toBe("window");
  });

  it("paginação: total e totalPages corretos com pageSize pequeno", async () => {
    await seedLaunches(
      Array.from({ length: 7 }, (_, i) => ({
        slug: `launch-${i}`,
        name: `Launch ${i}`,
        net: new Date(2026, 0, i + 1),
        netPrecision: "second" as const,
        status: "success" as const,
      })),
    );

    const result = await service.list({ sort: "-net", page: 1, pageSize: 3 }, now);
    expect(result.total).toBe(7);
    expect(result.items).toHaveLength(3);
    expect(result.totalPages).toBe(3);
  });

  it("toda resposta carrega meta com coverage (BR-13)", async () => {
    await seedLaunches([
      { slug: "unico", name: "Único", net: new Date("2026-01-01"), netPrecision: "second", status: "success" },
    ]);
    const result = await service.list({ sort: "-net", page: 1, pageSize: 25 }, now);
    expect(result.meta.coverage.launchCount).toBe(1);
    expect(result.meta.windowLabel).toBeTruthy();
  });
});

describe("LaunchesService.detail", () => {
  it("slug desconhecido -> LAUNCH_NOT_FOUND", async () => {
    await expect(service.detail("nao-existe", now)).rejects.toMatchObject({ code: "LAUNCH_NOT_FOUND" });
  });

  it("slug existente devolve LaunchDetail com sourceUrl e agencyAttemptCount", async () => {
    await seedLaunches([
      { slug: "detalhe", name: "Detalhe", net: new Date("2026-01-01"), netPrecision: "second", status: "success" },
    ]);
    const result = await service.detail("detalhe", now);
    expect(result.slug).toBe("detalhe");
    expect(result.sourceUrl).toContain("thespacedevs.com");
  });

  it("rocket do detail carrega reusable/maidenFlight — o RocketRef compacto de lista não tem esses campos", async () => {
    await prisma.rocketConfig.create({
      data: {
        id: 1,
        slug: "falcon-9-block-5",
        name: "Falcon 9",
        fullName: "Falcon 9 Block 5",
        families: ["Falcon"],
        reusable: true,
        maidenFlight: new Date("2015-12-22"),
      },
    });
    await prisma.launch.create({
      data: {
        externalId: randomUUID(),
        slug: "detalhe-foguete",
        name: "Detalhe com foguete",
        net: new Date("2026-01-01"),
        netPrecision: "second",
        status: "success",
        rocketConfigId: 1,
        programNames: [],
        llLastUpdated: now,
      },
    });

    const result = await service.detail("detalhe-foguete", now);
    expect(result.rocket?.reusable).toBe(true);
    expect(result.rocket?.maidenFlight).toBe(new Date("2015-12-22").toISOString());
  });
});

describe("LaunchesService.next — BR-09", () => {
  it("banco vazio -> next null, reason no_upcoming_launch, NUNCA lança", async () => {
    const result = await service.next(now);
    expect(result.next).toBeNull();
    expect(result.reason).toBe("no_upcoming_launch");
    expect(result.heroStep).toBeNull();
  });

  it("in_flight vence qualquer upcoming preciso", async () => {
    await seedLaunches([
      { slug: "voando", name: "Em Voo", net: new Date("2026-08-20"), netPrecision: "second", status: "in_flight" },
      { slug: "amanha", name: "Amanhã", net: new Date("2026-08-22"), netPrecision: "minute", status: "go" },
    ]);
    const result = await service.next(now);
    expect(result.next?.slug).toBe("voando");
    expect(result.heroStep).toBe(0);
  });

  it("sem in_flight, escolhe o upcoming mais próximo com precisão <= day", async () => {
    await seedLaunches([
      { slug: "longe-mas-preciso", name: "Longe", net: new Date("2026-12-01"), netPrecision: "day", status: "go" },
      { slug: "com-ano-apenas", name: "Só o ano", net: new Date("2026-08-22"), netPrecision: "year", status: "tbd" },
    ]);
    const result = await service.next(now);
    // "com-ano-apenas" é mais próximo no tempo, mas tem precisão grosseira demais
    // para o degrau 1 — o herói tem que preferir o preciso, mesmo mais distante.
    expect(result.next?.slug).toBe("longe-mas-preciso");
    expect(result.heroStep).toBe(1);
  });

  it("nada upcoming -> cai para o último concluído, isFallbackToPast=true", async () => {
    await seedLaunches([
      { slug: "passado", name: "Já Aconteceu", net: new Date("2026-08-01"), netPrecision: "second", status: "success" },
    ]);
    const result = await service.next(now);
    expect(result.next?.slug).toBe("passado");
    expect(result.heroStep).toBe(4);
    expect(result.isFallbackToPast).toBe(true);
  });
});

describe("LaunchesService.timeline — BR-08", () => {
  it("lado futuro só inclui tier <= day; lado passado inclui qualquer ATTEMPTED", async () => {
    await seedLaunches([
      { slug: "futuro-preciso", name: "Futuro Preciso", net: new Date("2026-08-24"), netPrecision: "hour", status: "go" },
      { slug: "futuro-impreciso", name: "Futuro Impreciso", net: new Date("2026-08-25"), netPrecision: "month", status: "tbd" },
      { slug: "passado", name: "Passado", net: new Date("2026-08-19"), netPrecision: "year", status: "success" },
    ]);

    const result = await service.timeline({ lookbackDays: 3, lookaheadDays: 7 }, now);
    const slugs = result.items.map((i) => i.slug);

    expect(slugs).toContain("futuro-preciso");
    expect(slugs).toContain("passado"); // passado entra mesmo com precisão de ano
    expect(slugs).not.toContain("futuro-impreciso"); // futuro grosseiro não entra
  });
});
