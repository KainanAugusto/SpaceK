import { afterAll, beforeEach, describe, expect, it } from "vitest";
import { PrismaService } from "../prisma/prisma.service";
import { RateLimiterService } from "./rate-limiter.service";

const prisma = new PrismaService();
beforeEach(async () => {
  await prisma.apiRequest.deleteMany();
});
afterAll(async () => {
  await prisma.apiRequest.deleteMany();
  await prisma.$disconnect();
});

describe("persistent request reservation — BR-13", () => {
  it("counts a request before transport and updates its result without duplicating it", async () => {
    const limiter = new RateLimiterService(prisma);
    const id = await limiter.acquire({ lane: "delta", endpoint: "launches/" });
    const reserved = await prisma.apiRequest.findUniqueOrThrow({
      where: { id },
    });
    expect(reserved.source).toBe("http");
    expect(reserved.httpStatus).toBeNull();
    await limiter.record({
      reservationId: id,
      lane: "delta",
      endpoint: "launches/",
      source: "http",
      httpStatus: 503,
      durationMs: 30,
    });
    expect(await prisma.apiRequest.count()).toBe(1);
    expect(
      (await prisma.apiRequest.findUniqueOrThrow({ where: { id } })).httpStatus,
    ).toBe(503);
  });

  it("concurrent lanes reserve distinct persisted slots", async () => {
    const limiter = new RateLimiterService(prisma);
    const ids = await Promise.all([
      limiter.acquire({ lane: "delta", endpoint: "launches/" }),
      limiter.acquire({
        lane: "upcoming_near",
        endpoint: "launches/upcoming/",
      }),
    ]);
    expect(new Set(ids).size).toBe(2);
    expect(await prisma.apiRequest.count()).toBe(2);
  });
});
