import { describe, expect, it } from "vitest";
import { computeActivityState, computeCadence } from "./cadence";

const now = new Date("2026-08-21T12:00:00Z");
const daysAgo = (d: number) => new Date(now.getTime() - d * 86_400_000);

describe("computeActivityState — BR-06", () => {
  it("nunca lançou (null) -> historical", () => {
    expect(computeActivityState(null, now)).toBe("historical");
  });

  it("bordas exatas: 365 dias -> active; 366 -> dormant", () => {
    expect(computeActivityState(daysAgo(365), now)).toBe("active");
    expect(computeActivityState(daysAgo(366), now)).toBe("dormant");
  });

  it("bordas exatas: 1825 dias -> dormant; 1826 -> historical", () => {
    expect(computeActivityState(daysAgo(1825), now)).toBe("dormant");
    expect(computeActivityState(daysAgo(1826), now)).toBe("historical");
  });

  it("hoje mesmo (0 dias) -> active", () => {
    expect(computeActivityState(now, now)).toBe("active");
  });
});

describe("computeCadence — BR-06", () => {
  it("não-active -> null, nunca 0,0/mês", () => {
    expect(computeCadence("dormant", 5)).toBeNull();
    expect(computeCadence("historical", 0)).toBeNull();
  });

  it("active com trailing365=45 -> 3.75 (frontend exibe 3,8/mês)", () => {
    expect(computeCadence("active", 45)).toBe(3.75);
  });

  it("active com trailing365=0 é defensivo (não esperado por construção) -> null, nunca 0.0", () => {
    expect(computeCadence("active", 0)).toBeNull();
  });

  it("active com trailing365=5 -> 0.4166... (frontend exibe contagem absoluta, não esta fração)", () => {
    expect(computeCadence("active", 5)).toBeCloseTo(0.41666666, 6);
  });
});
