import { describe, expect, it } from "vitest";
import { computeCountdownMode, shouldShowWindow, tierRank } from "./countdown-mode";

describe("computeCountdownMode — BR-08", () => {
  it('"minute" tica com segundos (exact) — tier de MINUTO, nunca confundir com mês', () => {
    expect(computeCountdownMode("minute")).toBe("exact");
  });

  it('"month" NUNCA tica — é a armadilha nº1 do projeto (M vs MIN já resolvida no mapper)', () => {
    expect(computeCountdownMode("month")).toBe("window");
    expect(computeCountdownMode("month")).not.toBe("exact");
  });

  it("second -> exact, hour -> hour, day -> day", () => {
    expect(computeCountdownMode("second")).toBe("exact");
    expect(computeCountdownMode("hour")).toBe("hour");
    expect(computeCountdownMode("day")).toBe("day");
  });

  it("quarter, half, year e unknown -> window (sem contador)", () => {
    for (const p of ["quarter_1", "quarter_4", "half_2", "year", "unknown"] as const) {
      expect(computeCountdownMode(p)).toBe("window");
    }
  });
});

describe("tierRank — usado pelo herói para o corte de BR-09", () => {
  it("second e minute têm o mesmo rank (ambos exact)", () => {
    expect(tierRank("second")).toBe(tierRank("minute"));
  });

  it("ordem crescente de grosseria: exact < hour < day < month-ish < year < unknown", () => {
    expect(tierRank("minute")).toBeLessThan(tierRank("hour"));
    expect(tierRank("hour")).toBeLessThan(tierRank("day"));
    expect(tierRank("day")).toBeLessThan(tierRank("month"));
    expect(tierRank("month")).toBeLessThan(tierRank("year"));
    expect(tierRank("year")).toBeLessThan(tierRank("unknown"));
  });

  it("quarter e half têm o mesmo rank que month (mesma grosseria)", () => {
    expect(tierRank("quarter_2")).toBe(tierRank("month"));
    expect(tierRank("half_1")).toBe(tierRank("month"));
  });
});

describe("shouldShowWindow — BR-08", () => {
  const start = new Date("2026-08-21T14:20:00Z");

  it("tier exact/hour com janela > 60min mostra a janela", () => {
    const end = new Date("2026-08-21T16:50:00Z"); // 150 min
    expect(shouldShowWindow("second", start, end)).toBe(true);
  });

  it("tier exact com janela curta (<=60min) não mostra", () => {
    const end = new Date("2026-08-21T14:50:00Z"); // 30 min
    expect(shouldShowWindow("second", start, end)).toBe(false);
  });

  it("tier day ou mais grosseiro nunca mostra janela, mesmo se longa", () => {
    const end = new Date("2026-08-21T20:00:00Z");
    expect(shouldShowWindow("day", start, end)).toBe(false);
    expect(shouldShowWindow("year", start, end)).toBe(false);
  });

  it("sem window_start ou window_end -> nunca mostra", () => {
    expect(shouldShowWindow("second", null, null)).toBe(false);
  });
});
