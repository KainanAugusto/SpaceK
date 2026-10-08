import { randomUUID } from "node:crypto";
import { afterAll, beforeEach, describe, expect, it } from "vitest";
import { PrismaService } from "../prisma/prisma.service";
import { loadFixture } from "../spacedevs/__fixtures__/load-fixture";
import { launchesPageSchema } from "../spacedevs/spacedevs.schemas";
import { mapLaunch } from "../spacedevs/spacedevs.mapper";
import { IngestRepository } from "../sync/ingest.repository";
import { LaunchesRepository } from "./launches.repository";
import { listLaunchesQuerySchema } from "./launches.schemas";

const prisma = new PrismaService();
const repository = new LaunchesRepository(prisma);
const now = new Date("2026-10-07T12:00:00Z");
async function clean() {
  await prisma.$executeRawUnsafe(
    "TRUNCATE launches, providers, rocket_configs, pads, locations, orbits, provider_stats RESTART IDENTITY CASCADE",
  );
}
beforeEach(async () => {
  await clean();
  const template = launchesPageSchema.parse(
    loadFixture("real/launches-page-0.json"),
  ).results[0]!;
  const launches = [
    { year: 2024, status: 3, name: "Atlas | Test Alpha", provider: 1001 },
    { year: 2023, status: 3, name: "Atlas | Test Beta", provider: 1001 },
    { year: 2024, status: 4, name: "Atlas | Test Gamma", provider: 1002 },
    { year: 2027, status: 1, name: "Atlas | Test Future", provider: 1001 },
  ].map((item) =>
    mapLaunch({
      ...template,
      id: randomUUID(),
      slug: item.name.toLowerCase().replaceAll(/[^a-z0-9]+/g, "-"),
      name: item.name,
      net: `${item.year}-05-01T12:00:00Z`,
      status: { id: item.status },
      launch_service_provider: {
        id: item.provider,
        name: `Provider ${item.provider}`,
        abbrev: null,
        type: null,
      },
    }),
  );
  await new IngestRepository(prisma).upsertPage(launches);
});
afterAll(async () => {
  await clean();
  await prisma.$disconnect();
});

describe("search composes with catalog filters", () => {
  it("preserves LL2 orbit ID zero and rejects negative IDs", () => {
    expect(listLaunchesQuerySchema.parse({ orbitId: "0" }).orbitId).toEqual([
      0,
    ]);
    expect(listLaunchesQuerySchema.safeParse({ orbitId: "-1" }).success).toBe(
      false,
    );
  });
  it("intersects search, year, provider, and status in both items and count", async () => {
    const result = await repository.list(
      listLaunchesQuerySchema.parse({
        q: "Atlas",
        year: 2024,
        providerId: "1001",
        status: "success",
      }),
      now,
    );
    expect(result.total).toBe(1);
    expect(result.items.map((item) => item.name)).toEqual([
      "Atlas | Test Alpha",
    ]);
  });
  it("respects dates, outcome, empty results, and explicit sorting", async () => {
    const result = await repository.list(
      listLaunchesQuerySchema.parse({
        q: "Atlas",
        from: "2023-01-01",
        to: "2024-12-31",
        outcome: "decided",
        sort: "name",
      }),
      now,
    );
    expect(result.total).toBe(3);
    expect(result.items.map((item) => item.name)).toEqual([
      "Atlas | Test Alpha",
      "Atlas | Test Beta",
      "Atlas | Test Gamma",
    ]);
    expect(
      (
        await repository.list(
          listLaunchesQuerySchema.parse({ q: "Atlas", year: 2000 }),
          now,
        )
      ).total,
    ).toBe(0);
  });
});
