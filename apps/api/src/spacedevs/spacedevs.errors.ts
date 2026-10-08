/** LL2 fora do ar, timeout, ou 5xx persistente após retry. */
export class SpaceDevsUnavailableError extends Error {
  constructor(cause?: unknown) {
    super("Launch Library 2 is currently unavailable");
    this.name = "SpaceDevsUnavailableError";
    if (cause !== undefined) this.cause = cause;
  }
}

/** Circuit breaker aberto — falhas recentes demais para tentar de novo agora. */
export class SpaceDevsBreakerOpenError extends Error {
  constructor(readonly openUntil: Date) {
    super(`Circuit breaker open until ${openUntil.toISOString()}`);
    this.name = "SpaceDevsBreakerOpenError";
  }
}

/**
 * A resposta não bate com o schema esperado — a LL2 mudou o contrato.
 * `contractHealth: 'degraded'` em GET /meta/sync. Ver BR-13.
 */
/**
 * Transport mal configurado para o teste/dev atual — nunca vem da rede.
 * Retentar não ajuda (o resultado é determinístico), então o client
 * propaga na hora, sem consumir orçamento nem esperar backoff.
 */
export class SpaceDevsTransportConfigError extends Error {
  constructor(message: string) {
    super(message);
    this.name = "SpaceDevsTransportConfigError";
  }
}

export class SpaceDevsContractError extends Error {
  constructor(
    readonly endpoint: string,
    cause: unknown,
  ) {
    super(`Response from ${endpoint} does not match the expected schema`);
    this.name = "SpaceDevsContractError";
    this.cause = cause;
  }
}
