/**
 * Constantes do pipeline de sync. Orçamento e cadência em
 * docs/05-pipeline-de-dados.md.
 */

/** LL2 corta `limit` acima disso em silêncio. Sempre pedir o máximo. */
export const BACKFILL_PAGE_LIMIT = 100;

/**
 * `running` com `startedAt` mais antigo que isto é assumido por takeover —
 * processo morto não trava o sync para sempre. Ver docs/05, "Lock e
 * concorrência".
 */
export const STALE_LOCK_TIMEOUT_MS = 2 * 60 * 60 * 1_000; // 2h

// --- delta ------------------------------------------------------------ BR-13
/**
 * Teto de páginas por passe. Ultrapassar isto sem esgotar as páginas
 * disponíveis marca o passe `partial` e NÃO avança a watermark — avançar
 * depois de ler só parte perde dado para sempre e nada levanta erro.
 */
export const DELTA_MAX_PAGES = 5;

// --- dimensions ---------------------------------------------------------
export const LAUNCHER_CONFIGURATIONS_MAX_PAGES = 6; // 532 registros / 100
export const AGENCIES_PAGE_LIMIT = 50; // medido: 350 agências
export const AGENCIES_MAX_PAGES = 7;

// --- reconcile ------------------------------------------------------------
/** Drift tolerado antes de soar alarme — corpus pequeno, tolerância zero. */
export const RECONCILE_DRIFT_TOLERANCE = 0;
/** 1 request pra sonda de count + até isto pra revarrer o ano corrente. Teto total: docs/05, "até 4". */
export const RECONCILE_YEAR_RESCAN_MAX_PAGES = 3;
