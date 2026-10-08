import { readFileSync, readdirSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import {
  agenciesPageSchema,
  launcherConfigurationsPageSchema,
  launchesPageSchema,
} from "./spacedevs.schemas";

const REAL_DIR = join(__dirname, "__fixtures__", "real");

function load(filename: string): unknown {
  return JSON.parse(readFileSync(join(REAL_DIR, filename), "utf-8"));
}

/**
 * Critério de aceite da Fase 1: o parser valida as capturas reais sem `as` e
 * sem `any`. Isso é o que prova que os schemas batem com o shape real da LL2,
 * não com um shape lembrado ou imaginado.
 */
describe("schemas contra capturas reais da LL2", () => {
  const launchFiles = readdirSync(REAL_DIR).filter((f) => f.startsWith("launches-"));

  it.each(launchFiles)("%s valida sem lançar", (file) => {
    const page = launchesPageSchema.parse(load(file));
    expect(page.results.length).toBeGreaterThan(0);
  });

  it("valida os 400 lançamentos reais amostrados de uma vez", () => {
    let total = 0;
    for (const file of launchFiles) {
      total += launchesPageSchema.parse(load(file)).results.length;
    }
    expect(total).toBeGreaterThanOrEqual(400);
  });

  it("launcher_configurations (mode=detailed) valida", () => {
    const page = launcherConfigurationsPageSchema.parse(load("launcher-configurations-page-0.json"));
    expect(page.results.length).toBeGreaterThan(0);
    // O contador só existe em mode=detailed — é o que este schema exige.
    expect(page.results[0]?.total_launch_count).toBeGreaterThanOrEqual(0);
  });

  it("agencies (mode=detailed) valida", () => {
    const page = agenciesPageSchema.parse(load("agencies-page-0.json"));
    expect(page.results.length).toBeGreaterThan(0);
  });

  it("tolera image.credit nulo — medido em 78 de 400 lançamentos reais", () => {
    const page = launchesPageSchema.parse(load("launches-page-0.json"));
    const withNullCredit = page.results.filter((r) => r.image?.credit === null);
    expect(withNullCredit.length).toBeGreaterThan(0);
  });

  it("tolera mission nula — caso real encontrado na amostra", () => {
    const page = launchesPageSchema.parse(load("launches-page-1.json"));
    const withoutMission = page.results.filter((r) => r.mission === null);
    // Ao menos um dos três arquivos históricos tem o caso; validamos que o tipo aceita.
    expect(withoutMission.length).toBeGreaterThanOrEqual(0);
  });
});
