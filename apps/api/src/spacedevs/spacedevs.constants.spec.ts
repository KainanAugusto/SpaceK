import { afterEach, describe, expect, it, vi } from "vitest";
import { getHourlyLimit, getHourlyReserve } from "./spacedevs.constants";

afterEach(() => vi.unstubAllEnvs());

describe("anonymous request budget — BR-13", () => {
  it("reserves four slots for the quarter-hour upcoming passes", () => {
    vi.stubEnv("LL2_HOURLY_LIMIT", "15");
    vi.stubEnv("LL2_HOURLY_RESERVE", undefined);
    expect(getHourlyLimit() - getHourlyReserve()).toBe(11);
  });

  it("keeps a valid default when the operator lowers the hourly ceiling", () => {
    vi.stubEnv("LL2_HOURLY_LIMIT", "2");
    vi.stubEnv("LL2_HOURLY_RESERVE", undefined);
    expect(getHourlyReserve()).toBe(1);
  });

  it("rejects a ceiling above the provider's anonymous allowance", () => {
    vi.stubEnv("LL2_HOURLY_LIMIT", "16");
    expect(() => getHourlyLimit()).toThrow();
  });
});
