/**
 * Constantes do cliente LL2. Único módulo que fala com ll.thespacedevs.com —
 * ver docs/01-arquitetura.md. Orçamento medido em docs/05-pipeline-de-dados.md.
 */
import { z } from "zod";

export const LL2_PAGE_LIMIT = 100; // o servidor corta valores maiores em silêncio

export const LL2_REQUEST_TIMEOUT_MS = 30_000; // medido: 12–29s em respostas grandes

// Retry e circuit breaker. O breaker é estado em memória do processo — perdê-lo
// num restart só significa "tentar mais uma vez", o que é seguro; é diferente do
// orçamento (o ledger), que TEM que sobreviver ao restart. Ver docs/05.
export const LL2_MAX_RETRIES = 3;
export const LL2_BACKOFF_BASE_MS = 1_000;
export const LL2_BACKOFF_MAX_MS = 30_000;
export const LL2_BREAKER_FAILURE_THRESHOLD = 3;
export const LL2_BREAKER_OPEN_MS = 30 * 60 * 1_000; // 30 min

export const LL2_ROLLING_WINDOW_MS = 60 * 60 * 1_000; // a janela móvel do orçamento

export function getHourlyLimit(): number {
  return z.coerce
    .number()
    .int()
    .min(1)
    .max(15)
    .parse(process.env.LL2_HOURLY_LIMIT ?? 15);
}

export function getHourlyReserve(): number {
  return z.coerce
    .number()
    .int()
    .min(0)
    .max(getHourlyLimit() - 1)
    .parse(process.env.LL2_HOURLY_RESERVE ?? Math.min(4, getHourlyLimit() - 1));
}

export function getBaseUrl(): string {
  return process.env.LL2_BASE_URL ?? "https://ll.thespacedevs.com/2.3.0";
}

export function getUserAgent(): string {
  return process.env.LL2_USER_AGENT ?? "SpaceK/1.0";
}
