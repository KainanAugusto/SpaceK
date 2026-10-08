import { describe, expect, it } from "vitest";
import { loadFixture } from "./__fixtures__/load-fixture";
import { mapLaunch } from "./spacedevs.mapper";
import { launchesPageSchema } from "./spacedevs.schemas";

/**
 * Casos mutados à mão que a amostra real não cobre. Cada um prova UMA
 * regra específica de BR-01/BR-08/BR-11. Ver __fixtures__/manifest.json.
 */
function mapAdversarial(filename: string) {
  const page = launchesPageSchema.parse(loadFixture(`adversarial/${filename}`));
  const [item] = page.results;
  if (!item) throw new Error(`fixture adversarial vazia: ${filename}`);
  return mapLaunch(item);
}

describe("net_precision desconhecido — BR-08", () => {
  it('abbrev "DECADE" (inexistente) mapeia para unknown, nunca para second', () => {
    const mapped = mapAdversarial("net-precision-unknown.json");
    expect(mapped.launch.netPrecision).toBe("unknown");
    expect(mapped.launch.netPrecision).not.toBe("second");
  });
});

describe("pad sem coordenada — BR-11", () => {
  it("latitude e longitude nulas são preservadas como null, não convertidas para 0", () => {
    const mapped = mapAdversarial("pad-missing-coordinates.json");
    expect(mapped.pad?.latitude).toBeNull();
    expect(mapped.pad?.longitude).toBeNull();
  });
});

describe("pad em (0,0) — BR-11", () => {
  it("o mapper preserva (0,0) tal como veio; a regra que trata como ausência vive fora do mapper", () => {
    const mapped = mapAdversarial("pad-zero-zero-coordinates.json");
    expect(mapped.pad?.latitude).toBe(0);
    expect(mapped.pad?.longitude).toBe(0);
    // Nota: NÃO é papel do mapper decidir que (0,0) é ausência — isso é uma
    // regra de agregação/apresentação (BR-11), não uma regra de mapeamento de
    // tipo. O mapper espelha a fonte fielmente; mascarar aqui esconderia a
    // diferença entre "a LL2 mandou (0,0)" e "nosso pipeline zerou por erro".
  });
});

describe("órfãos — status e net discordando (BR-01)", () => {
  it("status=Success com net no futuro distante ainda mapeia (é a camada de regra que classifica ORPHAN)", () => {
    const mapped = mapAdversarial("orphan-success-future-net.json");
    expect(mapped.launch.status).toBe("success");
    expect(mapped.launch.net.getUTCFullYear()).toBe(2099);
    // O mapper não decide elegibilidade — só traduz o dado. BR-01 classifica
    // isto como ORPHAN na camada de regra pura (classify.ts, Fase 3), a
    // partir exatamente destes dois campos preservados sem alteração.
  });

  it("status=Go com net no passado também mapeia sem alteração", () => {
    const mapped = mapAdversarial("orphan-go-past-net.json");
    expect(mapped.launch.status).toBe("go");
    expect(mapped.launch.net.getUTCFullYear()).toBe(2020);
  });
});

describe("operador nulo — BR-01", () => {
  it("launch_service_provider null -> provider null, providerId null, mas o lançamento mapeia inteiro", () => {
    const mapped = mapAdversarial("provider-null.json");
    expect(mapped.provider).toBeNull();
    expect(mapped.launch.providerId).toBeNull();
    // O resto do lançamento continua íntegro — operador nulo não invalida a linha.
    expect(mapped.launch.name).toContain("Starlink");
    expect(mapped.rocketConfig).not.toBeNull();
  });
});
