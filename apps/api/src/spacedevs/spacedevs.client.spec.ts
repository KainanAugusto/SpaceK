import { describe, expect, it, vi } from "vitest";
import { SpaceDevsClient } from "./spacedevs.client";
import type { RateLimiterService } from "./rate-limiter.service";
import { FixtureTransport } from "./transport/fixture.transport";
import { loadFixture } from "./__fixtures__/load-fixture";
import { LL2_MAX_RETRIES } from "./spacedevs.constants";
import type { SpaceDevsTransport } from "./transport/transport.interface";

/**
 * RateLimiterService com Prisma stub — este spec testa a composição do
 * client (transport -> limiter -> schema), não a persistência do ledger
 * (isso é rate-limiter.service e rate-limit.rules, já cobertos).
 */
function fakeRateLimiter() {
  const acquire = vi.fn().mockResolvedValue(undefined);
  const record = vi.fn().mockResolvedValue(undefined);
  return { acquire, record } as unknown as RateLimiterService;
}

describe("SpaceDevsClient + FixtureTransport — end to end sem rede", () => {
  it("records each failed HTTP response once, including retries", async () => {
    vi.useFakeTimers();
    try {
      const transport: SpaceDevsTransport = {
        source: "http",
        get: vi
          .fn()
          .mockResolvedValue({
            status: 503,
            header: () => null,
            json: async () => ({}),
          }),
      };
      const limiter = fakeRateLimiter();
      const result = new SpaceDevsClient(transport, limiter).listLaunches(
        {},
        "delta",
      );
      const rejection = expect(result).rejects.toThrow();
      await vi.runAllTimersAsync();
      await rejection;
      expect(limiter.record).toHaveBeenCalledTimes(LL2_MAX_RETRIES + 1);
      expect(limiter.acquire).toHaveBeenCalledTimes(LL2_MAX_RETRIES + 1);
    } finally {
      vi.useRealTimers();
    }
  });
  it("listLaunches devolve página validada e tipada a partir de fixture real", async () => {
    const transport = new FixtureTransport({
      "launches/": [loadFixture("real/launches-page-0.json")],
    });
    const rateLimiter = fakeRateLimiter();
    const client = new SpaceDevsClient(transport, rateLimiter);

    const page = await client.listLaunches({}, "backfill");

    expect(page.results.length).toBe(100);
    expect(page.results[0]?.name).toContain("Starlink");
  });

  it("fixture NÃO passa pelo rate limiter — source='fixture' pula acquire()", async () => {
    const transport = new FixtureTransport({
      "launches/": [loadFixture("real/launches-page-0.json")],
    });
    const rateLimiter = fakeRateLimiter();
    const client = new SpaceDevsClient(transport, rateLimiter);

    await client.listLaunches({}, "backfill");

    expect(rateLimiter.acquire).not.toHaveBeenCalled();
  });

  it("fixture AINDA é gravada no ledger, com source='fixture' (auditável, mas fora do orçamento)", async () => {
    const transport = new FixtureTransport({
      "launches/": [loadFixture("real/launches-page-0.json")],
    });
    const rateLimiter = fakeRateLimiter();
    const client = new SpaceDevsClient(transport, rateLimiter);

    await client.listLaunches({}, "backfill");

    expect(rateLimiter.record).toHaveBeenCalledWith(
      expect.objectContaining({ source: "fixture", lane: "backfill" }),
    );
  });

  it("páginas consecutivas de fixture são consumidas em ordem", async () => {
    const transport = new FixtureTransport({
      "launches/": [
        loadFixture("real/launches-page-0.json"),
        loadFixture("real/launches-page-1.json"),
      ],
    });
    const rateLimiter = fakeRateLimiter();
    const client = new SpaceDevsClient(transport, rateLimiter);

    const first = await client.listLaunches({ offset: 0 }, "backfill");
    const second = await client.listLaunches({ offset: 100 }, "backfill");

    expect(first.results[0]?.name).not.toBe(second.results[0]?.name);
  });

  it("mode=detailed é obrigatório para launcher_configurations — o client já manda por padrão", async () => {
    const transport = new FixtureTransport({
      "launcher_configurations/": [
        loadFixture("real/launcher-configurations-page-0.json"),
      ],
    });
    const rateLimiter = fakeRateLimiter();
    const client = new SpaceDevsClient(transport, rateLimiter);

    const page = await client.listLauncherConfigurations({}, "dimensions");
    // Só existe em mode=detailed — se o client mandasse list/normal por engano,
    // o schema (que exige total_launch_count) rejeitaria a fixture capturada
    // em mode=detailed contra um shape mais pobre. Aqui provamos que valida.
    expect(page.results[0]?.total_launch_count).toBeGreaterThanOrEqual(0);
  });

  it("fixture esgotada lança erro claro, não repete a última em silêncio", async () => {
    const transport = new FixtureTransport({
      "launches/": [loadFixture("real/launches-page-0.json")],
    });
    const rateLimiter = fakeRateLimiter();
    const client = new SpaceDevsClient(transport, rateLimiter);

    await client.listLaunches({}, "backfill");
    await expect(client.listLaunches({}, "backfill")).rejects.toThrow(
      /esgotadas/,
    );
  });
});
