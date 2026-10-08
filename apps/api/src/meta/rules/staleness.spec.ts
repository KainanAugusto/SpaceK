import { describe, expect, it } from "vitest";
import { classifyStaleness } from "./staleness";

const now = new Date("2026-08-18T12:00:00Z");
const hoursAgo = (h: number) => new Date(now.getTime() - h * 3_600_000);

describe("classifyStaleness — BR-13", () => {
  it("nunca sincronizou -> critical, nunca fresh", () => {
    // Banco vazio é o caso mais velho possível. A UI tem que dizer isso no
    // primeiro deploy, antes de existir qualquer dado.
    expect(classifyStaleness(null, now)).toBe("critical");
  });

  it("1 hora atrás -> fresh", () => {
    expect(classifyStaleness(hoursAgo(1), now)).toBe("fresh");
  });

  it("3 horas atrás -> stale", () => {
    expect(classifyStaleness(hoursAgo(3), now)).toBe("stale");
  });

  it("30 horas atrás -> critical", () => {
    expect(classifyStaleness(hoursAgo(30), now)).toBe("critical");
  });

  it("bordas exatas: 2h vira stale, 24h vira critical", () => {
    expect(classifyStaleness(hoursAgo(1.99), now)).toBe("fresh");
    expect(classifyStaleness(hoursAgo(2), now)).toBe("stale");
    expect(classifyStaleness(hoursAgo(23.99), now)).toBe("stale");
    expect(classifyStaleness(hoursAgo(24), now)).toBe("critical");
  });
});
