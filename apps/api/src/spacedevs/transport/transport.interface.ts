/**
 * Abstração mínima sobre a resposta HTTP — o suficiente para o client ler
 * status, header e corpo, seja de um `fetch()` real ou de uma fixture local.
 */
export interface SpaceDevsResponse {
  readonly status: number;
  header(name: string): string | null;
  json(): Promise<unknown>;
}

/**
 * `source` decide duas coisas no client: se passa pelo rate limiter (`http`
 * sim, `fixture` não) e como a chamada é gravada no ledger. Nunca adicionar
 * um terceiro transport sem decidir os dois.
 */
export interface SpaceDevsTransport {
  readonly source: "http" | "fixture";
  get(path: string, params: Record<string, string | number | undefined>): Promise<SpaceDevsResponse>;
}
