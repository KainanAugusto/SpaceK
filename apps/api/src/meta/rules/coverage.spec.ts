import { describe, expect, it } from "vitest";
import { computeCoverage } from "./coverage";

const base = {
  launchCount: 0,
  expectedCount: null as number | null,
  fromNet: null as Date | null,
  toNet: null as Date | null,
  backfillCompletedAt: null as Date | null,
};

describe("computeCoverage — BR-13", () => {
  it("banco vazio -> não é completo, e reporta zero honestamente", () => {
    const c = computeCoverage(base);
    expect(c.launchCount).toBe(0);
    expect(c.isComplete).toBe(false);
    expect(c.fromNet).toBeNull();
  });

  it("backfill concluído e drift zero -> completo", () => {
    const c = computeCoverage({
      ...base,
      launchCount: 7_964,
      expectedCount: 7_964,
      backfillCompletedAt: new Date("2026-08-18T06:00:00Z"),
    });
    expect(c.isComplete).toBe(true);
  });

  it("backfill concluído MAS com drift -> não é completo", () => {
    // Perdemos linha. Backfill terminado não basta.
    const c = computeCoverage({
      ...base,
      launchCount: 7_900,
      expectedCount: 7_964,
      backfillCompletedAt: new Date("2026-08-18T06:00:00Z"),
    });
    expect(c.isComplete).toBe(false);
  });

  it("sem sonda de referência -> não afirma cobertura completa", () => {
    const c = computeCoverage({
      ...base,
      launchCount: 7_964,
      expectedCount: null,
      backfillCompletedAt: new Date("2026-08-18T06:00:00Z"),
    });
    expect(c.isComplete).toBe(false);
  });
});
