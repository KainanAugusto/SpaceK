import { describe, expect, it } from "vitest";
import { computeMomentum } from "./momentum";

describe("computeMomentum — BR-05", () => {
  it("base < 6 -> null (piso), nunca 0 nem uma fração calculada", () => {
    expect(computeMomentum(10, 5)).toBeNull();
    expect(computeMomentum(0, 0)).toBeNull();
  });

  it("base=6, atual=6 -> 0.0, que É valor — 0.0 !== null", () => {
    const result = computeMomentum(6, 6);
    expect(result).toBe(0.0);
    expect(result).not.toBeNull();
  });

  it("base=8, atual=0 -> -1.0 (-100%), não null — é a informação mais importante", () => {
    expect(computeMomentum(0, 8)).toBe(-1.0);
  });

  it("base=113, atual=140 -> reproduz o exemplo do domínio (+24% arredondado)", () => {
    const result = computeMomentum(140, 113);
    expect(result).toBeCloseTo(0.23893805309734514, 10);
    expect(Math.round(result! * 100)).toBe(24);
  });

  it("nunca +Infinity quando base=0 e atual>0", () => {
    const result = computeMomentum(10, 0);
    expect(result).toBeNull();
    expect(result).not.toBe(Infinity);
  });

  it("base exatamente no piso (6) é elegível; 5 não é — borda exata", () => {
    expect(computeMomentum(6, 6)).not.toBeNull();
    expect(computeMomentum(5, 5)).toBeNull();
  });
});
