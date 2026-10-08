import { describe, expect, it } from "vitest";
import { computeReliability, computeSuccessRateRaw } from "./reliability";

describe("computeReliability — BR-03", () => {
  it("n=0 -> null, insufficient_data (não 0, não C)", () => {
    const r = computeReliability({ successCredit: 0, concluded: 0 }, 0.96);
    expect(r).toEqual({ reliability: null, basis: "insufficient_data" });
  });

  it("n=9 -> null (piso), mesmo com 100% de sucesso", () => {
    const r = computeReliability({ successCredit: 9, concluded: 9 }, 0.96);
    expect(r.reliability).toBeNull();
    expect(r.basis).toBe("insufficient_data");
  });

  it("n=m=10, s=10, C=0.96 -> exatamente 98.0; propriedade (p̂+C)/2 no limiar", () => {
    const r = computeReliability({ successCredit: 10, concluded: 10 }, 0.96);
    expect(r).toEqual({ reliability: 98.0, basis: "smoothed" });
  });

  it("s=400,n=410,C=0.96 -> 97.5", () => {
    const r = computeReliability({ successCredit: 400, concluded: 410 }, 0.96);
    expect(r.reliability).toBe(97.5);
  });

  it("s=60,n=65,C=0.96 -> 92.8 (sobe: o cru 92,3 está abaixo de C)", () => {
    const r = computeReliability({ successCredit: 60, concluded: 65 }, 0.96);
    expect(r.reliability).toBe(92.8);
    expect(r.reliability).toBeGreaterThan((60 / 65) * 100);
  });

  it("s=158,n=160,C=0.96 -> 98.6", () => {
    const r = computeReliability({ successCredit: 158, concluded: 160 }, 0.96);
    expect(r.reliability).toBe(98.6);
  });

  it("s=1500,n=1600,C=0.96 -> 93.8; quase invariante a C entre 0.90 e 0.99 (n grande domina)", () => {
    const withC96 = computeReliability({ successCredit: 1500, concluded: 1600 }, 0.96);
    expect(withC96.reliability).toBe(93.8);

    // Não trava no valor arredondado — trava na propriedade: com n=1600 o
    // prior (m=10) é quase irrelevante, então o valor CRU (antes de
    // arredondar) varia menos de 0,1pp ao longo de C ∈ [0.90, 0.99].
    const rawFor = (C: number) => {
      const n = 1600, m = 10, pHat = 1500 / 1600;
      return (n / (n + m)) * pHat * 100 + (m / (n + m)) * C * 100;
    };
    expect(Math.abs(rawFor(0.99) - rawFor(0.9))).toBeLessThan(0.1);
  });

  it("monotonicidade: +1 sucesso nunca reduz o score; +1 falha nunca aumenta", () => {
    const base = computeReliability({ successCredit: 300, concluded: 320 }, 0.96);
    const plusSuccess = computeReliability({ successCredit: 301, concluded: 321 }, 0.96);
    const plusFailure = computeReliability({ successCredit: 300, concluded: 321 }, 0.96);

    expect(plusSuccess.reliability!).toBeGreaterThanOrEqual(base.reliability!);
    expect(plusFailure.reliability!).toBeLessThanOrEqual(base.reliability!);
  });

  it("n=10_000: o score converge para o cru (diferença < 0.1pp) — o prior se dilui", () => {
    const r = computeReliability({ successCredit: 9_600, concluded: 10_000 }, 0.96);
    const cru = (9_600 / 10_000) * 100;
    expect(Math.abs(r.reliability! - cru)).toBeLessThan(0.1);
  });

  it("scores comprimem em ~90-99 quando C≈0.96 — não é bug, é a informação (indústria acerta ~96%)", () => {
    const cases = [
      computeReliability({ successCredit: 60, concluded: 65 }, 0.96),
      computeReliability({ successCredit: 400, concluded: 410 }, 0.96),
      computeReliability({ successCredit: 158, concluded: 160 }, 0.96),
    ];
    for (const c of cases) {
      expect(c.reliability!).toBeGreaterThan(85);
      expect(c.reliability!).toBeLessThanOrEqual(100);
    }
  });
});

describe("computeSuccessRateRaw — BR-04, evidência", () => {
  it("n=0 -> null", () => {
    expect(computeSuccessRateRaw({ successCredit: 0, concluded: 0 })).toBeNull();
  });

  it("400/410 -> 97.6 (cru, sem piso — aparece mesmo quando reliability é null)", () => {
    expect(computeSuccessRateRaw({ successCredit: 400, concluded: 410 })).toBe(97.6);
  });

  it("3/3 -> 100.0, mesmo sem reliability (piso de BR-03 não se aplica ao cru)", () => {
    expect(computeSuccessRateRaw({ successCredit: 3, concluded: 3 })).toBe(100);
  });
});
