import { getBaseUrl, getUserAgent, LL2_REQUEST_TIMEOUT_MS } from "../spacedevs.constants";
import type { SpaceDevsResponse, SpaceDevsTransport } from "./transport.interface";

function buildUrl(base: string, path: string, params: Record<string, string | number | undefined>): string {
  const url = new URL(path, base.endsWith("/") ? base : `${base}/`);
  for (const [key, value] of Object.entries(params)) {
    if (value !== undefined) url.searchParams.set(key, String(value));
  }
  return url.toString();
}

class FetchResponseAdapter implements SpaceDevsResponse {
  constructor(private readonly response: Response) {}

  get status(): number {
    return this.response.status;
  }

  header(name: string): string | null {
    return this.response.headers.get(name);
  }

  json(): Promise<unknown> {
    return this.response.json();
  }
}

/**
 * O ÚNICO lugar que abre uma conexão TCP para ll.thespacedevs.com.
 * Timeout via AbortSignal — medido: 12–29s em respostas grandes de
 * `mode=normal`, daí os 30s de `LL2_REQUEST_TIMEOUT_MS`.
 */
export class HttpTransport implements SpaceDevsTransport {
  readonly source = "http" as const;

  async get(
    path: string,
    params: Record<string, string | number | undefined>,
  ): Promise<SpaceDevsResponse> {
    const url = buildUrl(getBaseUrl(), path, params);
    const response = await fetch(url, {
      headers: { "User-Agent": getUserAgent(), Accept: "application/json" },
      signal: AbortSignal.timeout(LL2_REQUEST_TIMEOUT_MS),
    });
    return new FetchResponseAdapter(response);
  }
}
