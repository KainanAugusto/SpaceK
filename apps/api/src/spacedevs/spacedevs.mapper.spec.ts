import { readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import {
  mapAgencyDetailed,
  mapLaunch,
  mapLauncherConfigurationDetailed,
  mapLaunchStatus,
  mapNetPrecision,
} from "./spacedevs.mapper";
import {
  agenciesPageSchema,
  launcherConfigurationsPageSchema,
  launchesPageSchema,
} from "./spacedevs.schemas";

const REAL_DIR = join(__dirname, "__fixtures__", "real");

function loadLaunches(filename: string) {
  const raw = JSON.parse(readFileSync(join(REAL_DIR, filename), "utf-8"));
  return launchesPageSchema.parse(raw).results;
}

describe("mapLaunchStatus — todo id da LL2 mapeia, id desconhecido lança", () => {
  const cases: [number, string][] = [
    [1, "go"],
    [2, "tbd"],
    [3, "success"],
    [4, "failure"],
    [5, "hold"],
    [6, "in_flight"],
    [7, "partial_failure"],
    [8, "tbc"],
  ];

  it.each(cases)("id %i -> %s", (id, expected) => {
    expect(mapLaunchStatus(id)).toBe(expected);
  });

  it("id desconhecido lança, não inventa um status", () => {
    expect(() => mapLaunchStatus(99)).toThrow(/Unknown LL2 launch status id/);
  });
});

describe("mapNetPrecision — BR-08, a armadilha M vs MIN", () => {
  it('"MIN" -> minute (tica com segundos, tier exact)', () => {
    expect(mapNetPrecision("MIN")).toBe("minute");
  });

  it('"M" -> month, NUNCA minute — a armadilha nº1 do projeto', () => {
    // Se isto falhar, um lançamento a um ano de distância vai tickar segundos.
    expect(mapNetPrecision("M")).toBe("month");
    expect(mapNetPrecision("M")).not.toBe("minute");
  });

  it('"MONTH" também mapeia para month (variante observada)', () => {
    expect(mapNetPrecision("MONTH")).toBe("month");
  });

  it("todos os tiers documentados em BR-08 mapeiam", () => {
    const cases: [string, string][] = [
      ["SEC", "second"],
      ["HR", "hour"],
      ["DAY", "day"],
      ["Q1", "quarter_1"],
      ["Q4", "quarter_4"],
      ["H1", "half_1"],
      ["H2", "half_2"],
      ["Y", "year"],
      ["FY", "year"],
    ];
    for (const [abbrev, expected] of cases) {
      expect(mapNetPrecision(abbrev)).toBe(expected);
    }
  });

  it('abbrev desconhecido -> "unknown", nunca "second" (fallback conservador)', () => {
    expect(mapNetPrecision("XYZ")).toBe("unknown");
    expect(mapNetPrecision("")).toBe("unknown");
  });
});

describe("mapLaunch — contra a captura real (SpaceX Falcon 9 | Starlink Group 17-5)", () => {
  const launches = loadLaunches("launches-page-0.json");
  const spacexLaunch = launches.find((l) => l.name.includes("Starlink Group 17-5"));
  if (!spacexLaunch) throw new Error("fixture não contém o lançamento esperado");
  const mapped = mapLaunch(spacexLaunch);

  it("mapeia identidade e tempo", () => {
    expect(mapped.launch.slug).toBe("falcon-9-block-5-starlink-group-17-5");
    expect(mapped.launch.net.toISOString()).toBe("2025-08-18T16:26:49.000Z");
    expect(mapped.launch.netPrecision).toBe("second");
    expect(mapped.launch.status).toBe("success");
  });

  it("mapeia o operador sem inventar campo", () => {
    expect(mapped.provider).toEqual({
      id: 121,
      slug: "spacex-121",
      name: "SpaceX",
      abbrev: "SpX",
      type: "Commercial",
    });
    expect(mapped.launch.providerId).toBe(121);
  });

  it("families[] vira string[] a partir de objeto, não de string direta", () => {
    // A LL2 manda {response_mode,id,name} por família — o mapper extrai só o nome.
    expect(mapped.rocketConfig?.families).toEqual(["Falcon", "Falcon 9"]);
  });

  it("mapeia local com país do sítio, não do operador (BR-07)", () => {
    expect(mapped.location?.countryCode).toBe("US");
    expect(mapped.pad?.latitude).toBe(34.632);
    expect(mapped.pad?.longitude).toBe(-120.611);
  });

  it("mapeia órbita e os contadores de oráculo (BR-10)", () => {
    expect(mapped.orbit).toEqual({ id: 8, name: "Low Earth Orbit", abbrev: "LEO", celestialBody: "Earth" });
    expect(mapped.launch.agencyAttemptCount).toBe(552);
    expect(mapped.launch.orbitalAttemptCount).toBe(7034);
  });

  it("failreason vazio -> null, não string vazia (BR-11)", () => {
    expect(mapped.launch.failReason).toBeNull();
  });

  it("licença de imagem mapeada quando presente", () => {
    expect(mapped.launch.imageCredit).toBe("SpaceX");
    expect(mapped.launch.imageLicenseName).toBe("CC BY-NC 2.0");
  });
});

describe("mapLaunch — casos de borda reais", () => {
  it("failreason com texto é preservado (lançamento com falha real)", () => {
    const launches = [
      ...loadLaunches("launches-page-0.json"),
      ...loadLaunches("launches-page-1.json"),
      ...loadLaunches("launches-page-2.json"),
    ];
    const failed = launches.find((l) => l.failreason !== "");
    expect(failed).toBeDefined();
    const mapped = mapLaunch(failed!);
    expect(mapped.launch.failReason).toBe(failed!.failreason);
    expect(mapped.launch.failReason).not.toBe("");
  });

  it("image.credit nulo é preservado como null, não descartado (BR-11)", () => {
    const launches = loadLaunches("launches-page-0.json");
    const withNullCredit = launches.find((l) => l.image !== null && l.image.credit === null);
    expect(withNullCredit).toBeDefined();
    const mapped = mapLaunch(withNullCredit!);
    expect(mapped.launch.imageCredit).toBeNull();
    // A imagem em si existe — não é o caso de "sem imagem".
    expect(mapped.launch.imageUrl).not.toBeNull();
  });

  it("mission nula -> orbit null, missionName null, launch.orbitId null", () => {
    // Caso real único: "Ariane 64 | GO-1", em launches-upcoming.json.
    const launches = loadLaunches("launches-upcoming.json");
    const withoutMission = launches.find((l) => l.mission === null);
    expect(withoutMission).toBeDefined();
    const mapped = mapLaunch(withoutMission!);
    expect(mapped.orbit).toBeNull();
    expect(mapped.launch.missionName).toBeNull();
    expect(mapped.launch.orbitId).toBeNull();
  });

  it("upcoming com net_precision de ano não tica — mapeado como year, nunca second", () => {
    const upcoming = loadLaunches("launches-upcoming.json");
    const yearPrecision = upcoming.find((l) => l.net_precision?.abbrev === "Y");
    expect(yearPrecision).toBeDefined();
    const mapped = mapLaunch(yearPrecision!);
    expect(mapped.launch.netPrecision).toBe("year");
  });

  it("rocket.configuration.variant vazio -> null (medido: 103/400 casos reais)", () => {
    const launches = [...loadLaunches("launches-page-0.json"), ...loadLaunches("launches-page-1.json")];
    const withEmptyVariant = launches.find((l) => l.rocket?.configuration.variant === null);
    expect(withEmptyVariant).toBeDefined();
    const mapped = mapLaunch(withEmptyVariant!);
    expect(mapped.rocketConfig?.variant).toBeNull();
  });
});

describe("mapLaunch — dado histórico real de PRODUÇÃO (não mirror): 1957-1960", () => {
  // launches-historical-1957-production.json: capturado direto de
  // ll.thespacedevs.com (não lldev), na sonda de 2 requests antes do
  // backfill real. O mirror reduzido não expõe estes casos.
  const historical = loadLaunches("launches-historical-1957-production.json");

  it("Sputnik 1 está na fixture, na primeira posição (ordering=net)", () => {
    expect(historical[0]?.name).toContain("Sputnik 1");
    expect(historical[0]?.net).toBe("1957-10-04T19:28:34Z");
  });

  it("net_precision NULO (objeto inteiro, não abbrev desconhecido) mapeia para unknown — medido: 99/100", () => {
    const withNullPrecision = historical.filter((l) => l.net_precision === null);
    expect(withNullPrecision.length).toBeGreaterThan(90);

    const mapped = mapLaunch(withNullPrecision[0]!);
    expect(mapped.launch.netPrecision).toBe("unknown");
  });

  it("failreason NULO (não string vazia) também vira null — medido: 85/100", () => {
    const withNullFailreason = historical.filter((l) => l.failreason === null);
    expect(withNullFailreason.length).toBeGreaterThan(70);

    const mapped = mapLaunch(withNullFailreason[0]!);
    expect(mapped.launch.failReason).toBeNull();
  });

  it("lançamento com net_precision presente E de verdade (não todos os históricos são nulos) ainda mapeia certo", () => {
    const withPrecision = historical.find((l) => l.net_precision !== null);
    expect(withPrecision).toBeDefined();
    const mapped = mapLaunch(withPrecision!);
    expect(mapped.launch.netPrecision).not.toBe("unknown");
  });
});

describe("mapLauncherConfigurationDetailed — contra captura real (Angara 1.2)", () => {
  it("mapeia os contadores que só existem em mode=detailed", () => {
    const raw = JSON.parse(readFileSync(join(REAL_DIR, "launcher-configurations-page-0.json"), "utf-8"));
    const configs = launcherConfigurationsPageSchema.parse(raw).results;
    const angara = configs.find((c) => c.full_name === "Angara 1.2");
    expect(angara).toBeDefined();

    const mapped = mapLauncherConfigurationDetailed(angara!);
    expect(mapped.llTotalLaunchCount).toBe(angara!.total_launch_count);
    expect(mapped.reusable).toBe(false);
    expect(mapped.maidenFlight?.toISOString().slice(0, 10)).toBe("2014-07-09");
  });
});

describe("mapAgencyDetailed — contra captura real", () => {
  it("mapeia país como array de alpha_2_code (multinacional é possível)", () => {
    const raw = JSON.parse(readFileSync(join(REAL_DIR, "agencies-page-0.json"), "utf-8"));
    const agencies = agenciesPageSchema.parse(raw).results;
    const withCountry = agencies.find((a) => a.country.length > 0);
    expect(withCountry).toBeDefined();

    const mapped = mapAgencyDetailed(withCountry!);
    expect(mapped.countryCodes).toEqual(withCountry!.country.map((c) => c.alpha_2_code));
  });

  it("wiki_url vazio -> null (medido: 3/350 casos reais)", () => {
    const raw = JSON.parse(readFileSync(join(REAL_DIR, "agencies-page-0.json"), "utf-8"));
    const agencies = agenciesPageSchema.parse(raw).results;
    const withEmptyWiki = agencies.find((a) => a.wiki_url === null && a.name.length > 0);
    expect(withEmptyWiki).toBeDefined();
    const mapped = mapAgencyDetailed(withEmptyWiki!);
    expect(mapped.wikiUrl).toBeNull();
  });
});
