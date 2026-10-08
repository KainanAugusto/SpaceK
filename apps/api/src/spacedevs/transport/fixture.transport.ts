import { SpaceDevsTransportConfigError } from "../spacedevs.errors";
import type { SpaceDevsResponse, SpaceDevsTransport } from "./transport.interface";

class FixtureResponse implements SpaceDevsResponse {
  readonly status = 200;

  constructor(private readonly body: unknown) {}

  header(): string | null {
    return null;
  }

  async json(): Promise<unknown> {
    return this.body;
  }
}

/**
 * Serve páginas pré-capturadas em vez de rede. `source = 'fixture'`: o client
 * não chama o rate limiter e o ledger não conta essas linhas no orçamento.
 * Custo zero, instantâneo — é o modo padrão de dev. Ver docs/05.
 *
 * Cada entrada do mapa é consumida em ordem por chamada a `path` com o mesmo
 * prefixo. Esgotar as páginas configuradas é erro de teste, não de produto —
 * lança explicitamente em vez de repetir a última em silêncio.
 */
export class FixtureTransport implements SpaceDevsTransport {
  readonly source = "fixture" as const;
  private readonly cursors = new Map<string, number>();

  constructor(private readonly pagesByEndpoint: Record<string, readonly unknown[]>) {}

  async get(path: string): Promise<SpaceDevsResponse> {
    const prefix = Object.keys(this.pagesByEndpoint).find((p) => path.startsWith(p));
    if (prefix === undefined) {
      throw new SpaceDevsTransportConfigError(
        `FixtureTransport: nenhuma fixture configurada para "${path}"`,
      );
    }

    const pages = this.pagesByEndpoint[prefix] as readonly unknown[];
    const cursor = this.cursors.get(prefix) ?? 0;
    if (cursor >= pages.length) {
      throw new SpaceDevsTransportConfigError(
        `FixtureTransport: fixtures de "${prefix}" esgotadas (${pages.length} configuradas)`,
      );
    }

    this.cursors.set(prefix, cursor + 1);
    return new FixtureResponse(pages[cursor]);
  }
}
