import { describe, expect, it } from "vitest";
import { computePartialPeriod, computeProjectedTotal } from "./partial-period";

describe("computePartialPeriod / computeProjectedTotal — BR-12", () => {
  it("15 de janeiro, 8 lançamentos -> elapsed = 0.041 < 0.25 -> projeção null, não 195", () => {
    const now = new Date("2025-01-15T00:00:00.000Z"); // 2025 não é bissexto
    const { isPartialYear, elapsed } = computePartialPeriod(2025, now);

    expect(isPartialYear).toBe(true);
    expect(elapsed).toBeCloseTo(15 / 365, 10);
    expect(computeProjectedTotal(8, elapsed)).toBeNull();
  });

  it("1 de julho (ano bissexto), 120 lançamentos -> elapsed = 0.5 -> projeção 240, marcada partial", () => {
    const now = new Date("2024-07-01T00:00:00.000Z"); // 2024 é bissexto: dia 183/366 = 0.5 exato
    const { isPartialYear, elapsed } = computePartialPeriod(2024, now);

    expect(isPartialYear).toBe(true);
    expect(elapsed).toBeCloseTo(0.5, 10);
    expect(computeProjectedTotal(120, elapsed)).toBe(240);
  });

  it("ano passado nunca é parcial, mesmo perto do fim de um ano corrente antigo", () => {
    const now = new Date("2026-08-22T00:00:00.000Z");
    const { isPartialYear, elapsed } = computePartialPeriod(2020, now);

    expect(isPartialYear).toBe(false);
    expect(elapsed).toBe(1);
  });

  it("elapsed exatamente no piso (0.25) ainda projeta; abaixo, não", () => {
    expect(computeProjectedTotal(25, 0.25)).toBe(100);
    expect(computeProjectedTotal(25, 0.2499999)).toBeNull();
  });
});
