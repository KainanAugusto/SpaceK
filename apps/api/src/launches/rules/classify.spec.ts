import { describe, expect, it } from "vitest";
import { classifyLaunch } from "./classify";

const now = new Date("2026-08-21T12:00:00Z");
const past = new Date("2026-08-20T12:00:00Z");
const future = new Date("2026-08-22T12:00:00Z");

describe("classifyLaunch — BR-01", () => {
  it("success no passado -> attempted e concluded", () => {
    const c = classifyLaunch("success", past, now);
    expect(c.attempted).toBe(true);
    expect(c.concluded).toBe(true);
    expect(c.orphan).toBe(false);
  });

  it("partial_failure no passado -> attempted e concluded (crédito é regra de BR-02, não daqui)", () => {
    const c = classifyLaunch("partial_failure", past, now);
    expect(c.attempted).toBe(true);
    expect(c.concluded).toBe(true);
  });

  it("in_flight no passado -> attempted, NÃO concluded (resultado ainda não existe)", () => {
    const c = classifyLaunch("in_flight", past, now);
    expect(c.attempted).toBe(true);
    expect(c.concluded).toBe(false);
  });

  it("tbd no futuro -> upcoming apenas", () => {
    const c = classifyLaunch("tbd", future, now);
    expect(c.upcoming).toBe(true);
    expect(c.attempted).toBe(false);
    expect(c.concluded).toBe(false);
    expect(c.orphan).toBe(false);
  });

  it("ÓRFÃO: success com net no futuro — o vazamento de dado velho medido em produção (1/100)", () => {
    const c = classifyLaunch("success", future, now);
    expect(c.orphan).toBe(true);
    expect(c.attempted).toBe(false);
    expect(c.upcoming).toBe(false);
    expect(c.isAwaitingResult).toBe(false); // status já resolvido, não é "aguardando"
  });

  it("ÓRFÃO: go com net no passado — linha nunca resolvida na fonte", () => {
    const c = classifyLaunch("go", past, now);
    expect(c.orphan).toBe(true);
    expect(c.isAwaitingResult).toBe(true); // este É o caso que isAwaitingResult cobre
  });

  it("hold com net no passado também é isAwaitingResult", () => {
    const c = classifyLaunch("hold", past, now);
    expect(c.isAwaitingResult).toBe(true);
  });

  it("borda exata: net === now ainda é upcoming — BR-01 define ATTEMPTED como net < now, não <=", () => {
    const c = classifyLaunch("go", now, now);
    expect(c.upcoming).toBe(true);
    expect(c.attempted).toBe(false);
    expect(c.isAwaitingResult).toBe(false); // ainda não passou, não há o que aguardar
  });

  it("1ms depois de now, o mesmo lançamento já é isAwaitingResult", () => {
    const justAfter = new Date(now.getTime() + 1);
    const c = classifyLaunch("go", now, justAfter);
    expect(c.upcoming).toBe(false);
    expect(c.isAwaitingResult).toBe(true);
  });
});
