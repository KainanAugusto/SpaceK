import { afterAll, beforeEach, describe, expect, it, vi } from "vitest";
import { PrismaService } from "../prisma/prisma.service";
import { RateLimiterService } from "./rate-limiter.service";
import { LL2_ROLLING_WINDOW_MS } from "./spacedevs.constants";

const prisma = new PrismaService();
beforeEach(async () => {
  await prisma.apiRequest.deleteMany();
});
afterAll(async () => {
  await prisma.apiRequest.deleteMany();
  await prisma.$disconnect();
});

describe("persistent request reservation — BR-13", () => {
  it("pauses dimensions at the bulk budget while preserving four upcoming slots", async () => {
    vi.stubEnv("LL2_HOURLY_LIMIT", "15");
    vi.stubEnv("LL2_HOURLY_RESERVE", "4");
    vi.useFakeTimers({ toFake: ["setTimeout", "clearTimeout"] });
    const timeout = vi.spyOn(globalThis, "setTimeout");
    let nowMs = Date.UTC(2026, 9, 8);
    const now = () => new Date(nowMs);

    try {
      await prisma.apiRequest.createMany({
        data: Array.from({ length: 11 }, () => ({
          lane: "dimensions" as const,
          endpoint: "agencies/",
          source: "http" as const,
          requestedAt: now(),
        })),
      });
      const limiter = new RateLimiterService(prisma);
      const waiting = limiter.acquire({ lane: "dimensions", endpoint: "agencies/" }, now);
      await vi.waitFor(() => {
        expect(timeout).toHaveBeenCalledWith(expect.any(Function), LL2_ROLLING_WINDOW_MS);
      });

      for (let i = 0; i < 4; i++) {
        await limiter.acquire({ lane: "upcoming_near", endpoint: "launches/upcoming/" }, now);
      }
      expect(await prisma.apiRequest.count()).toBe(15);

      nowMs += LL2_ROLLING_WINDOW_MS;
      await vi.advanceTimersByTimeAsync(LL2_ROLLING_WINDOW_MS);
      const resumedId = await waiting;
      expect(await prisma.apiRequest.findUniqueOrThrow({ where: { id: resumedId } })).toMatchObject({
        lane: "dimensions",
        requestedAt: now(),
      });
    } finally {
      timeout.mockRestore();
      vi.useRealTimers();
      vi.unstubAllEnvs();
    }
  });

  it("counts throttling responses as failures and opens the breaker", async () => {
    const limiter = new RateLimiterService(prisma);
    for (let i = 0; i < 3; i++) {
      await limiter.record({ lane: "delta", endpoint: "launches/", source: "http", httpStatus: 429, durationMs: 1 });
    }
    expect(limiter.breakerOpenUntil()).not.toBeNull();
    await expect(limiter.acquire({ lane: "upcoming_near", endpoint: "launches/upcoming/" })).rejects.toThrow("breaker");
    expect(await prisma.apiRequest.count()).toBe(3);
  });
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
