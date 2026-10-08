import { LL2_ROLLING_WINDOW_MS } from "./spacedevs.constants";

export interface RateLimitDecision {
  canProceed: boolean;
  /** 0 quando canProceed. Senão, quanto esperar até o request mais antigo saber da janela. */
  waitMs: number;
  usedInWindow: number;
}

/**
 * Decide se um novo request cabe no orçamento, a partir dos timestamps já
 * gastos na janela móvel de 1h. Função pura: `now` entra como parâmetro, para
 * que o teste com clock falso exista. O I/O (ler o ledger, dormir, gravar) fica
 * no rate-limiter.service.ts — este arquivo não sabe que existe Postgres.
 *
 * Orçamento esgotado -> espera, nunca falha. `BR-13`, docs/05-pipeline-de-dados.md.
 */
export function decideRateLimit(
  requestTimestampsMs: readonly number[],
  nowMs: number,
  limit: number,
): RateLimitDecision {
  const windowStart = nowMs - LL2_ROLLING_WINDOW_MS;
  const inWindow = requestTimestampsMs.filter((t) => t > windowStart).sort((a, b) => a - b);

  if (inWindow.length < limit) {
    return { canProceed: true, waitMs: 0, usedInWindow: inWindow.length };
  }

  // Todos os `limit` slots estão ocupados. O próximo abre quando o request mais
  // antigo da janela sair dela — nunca antes.
  const oldest = inWindow[0] as number;
  const waitMs = Math.max(0, oldest + LL2_ROLLING_WINDOW_MS - nowMs);
  return { canProceed: false, waitMs, usedInWindow: inWindow.length };
}

export interface BreakerState {
  consecutiveFailures: number;
  openUntilMs: number | null;
}

export const INITIAL_BREAKER_STATE: BreakerState = { consecutiveFailures: 0, openUntilMs: null };

export function isBreakerOpen(state: BreakerState, nowMs: number): boolean {
  return state.openUntilMs !== null && nowMs < state.openUntilMs;
}

/**
 * Transição do circuit breaker. 3 falhas seguidas abrem o breaker por 30 min;
 * um sucesso zera o contador. Ver docs/05-pipeline-de-dados.md.
 */
export function nextBreakerState(
  state: BreakerState,
  outcome: "success" | "failure",
  nowMs: number,
  failureThreshold: number,
  openDurationMs: number,
): BreakerState {
  if (outcome === "success") {
    return { consecutiveFailures: 0, openUntilMs: null };
  }

  const consecutiveFailures = state.consecutiveFailures + 1;
  if (consecutiveFailures >= failureThreshold) {
    return { consecutiveFailures, openUntilMs: nowMs + openDurationMs };
  }
  return { consecutiveFailures, openUntilMs: state.openUntilMs };
}

/**
 * Backoff exponencial com jitter completo (0..cap), o padrão que evita todo
 * cliente retentando no mesmo instante depois de uma falha compartilhada.
 * `random` é injetável para determinismo em teste.
 */
export function computeBackoffMs(
  attempt: number,
  baseMs: number,
  maxMs: number,
  random: () => number = Math.random,
): number {
  const cap = Math.min(maxMs, baseMs * 2 ** attempt);
  return Math.floor(random() * cap);
}

/**
 * Header `Retry-After` pode vir em segundos ("120") ou data HTTP.
 * Formato inesperado -> null, e o caller cai para o backoff padrão.
 */
export function parseRetryAfterMs(header: string | null, nowMs: number): number | null {
  if (header === null) return null;

  const seconds = Number(header);
  if (Number.isFinite(seconds) && seconds >= 0) return seconds * 1_000;

  const asDate = Date.parse(header);
  if (!Number.isNaN(asDate)) return Math.max(0, asDate - nowMs);

  return null;
}
