import { describe, expect, it } from "vitest";
import { type HeroCandidates, selectHero } from "./hero";

const empty: HeroCandidates<string> = {
  inFlight: null,
  exactOrDay: null,
  throughMonth: null,
  anyUpcoming: null,
  lastConcluded: null,
};

describe("selectHero — BR-09", () => {
  it("in_flight vence tudo, mesmo com outros degraus preenchidos", () => {
    const result = selectHero({ ...empty, inFlight: "voando", exactOrDay: "outro", anyUpcoming: "outro2" });
    expect(result).toEqual({ launch: "voando", step: 0, isFallbackToPast: false });
  });

  it("sem in_flight, cai para exactOrDay (degrau 1)", () => {
    const result = selectHero({ ...empty, exactOrDay: "amanha", throughMonth: "mes" });
    expect(result).toEqual({ launch: "amanha", step: 1, isFallbackToPast: false });
  });

  it("sem degrau 0/1, cai para throughMonth (degrau 2)", () => {
    const result = selectHero({ ...empty, throughMonth: "mes-que-vem", anyUpcoming: "outro" });
    expect(result).toEqual({ launch: "mes-que-vem", step: 2, isFallbackToPast: false });
  });

  it("sem 0/1/2, cai para qualquer upcoming (degrau 3)", () => {
    const result = selectHero({ ...empty, anyUpcoming: "so-isso-existe" });
    expect(result).toEqual({ launch: "so-isso-existe", step: 3, isFallbackToPast: false });
  });

  it("nada upcoming -> último concluído, isFallbackToPast=true (degrau 4)", () => {
    const result = selectHero({ ...empty, lastConcluded: "ultimo-passado" });
    expect(result).toEqual({ launch: "ultimo-passado", step: 4, isFallbackToPast: true });
  });

  it("nada em lugar nenhum -> null, nunca lança e nunca inventa herói", () => {
    expect(selectHero(empty)).toBeNull();
  });
});
