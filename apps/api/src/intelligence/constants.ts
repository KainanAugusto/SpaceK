/**
 * Espelho das constantes de docs/03-regras-de-negocio.md.
 *
 * Este arquivo é a ÚNICA fonte destes valores no código. Número mágico em meio a
 * cálculo é bug. Mudou um valor? Atualiza a regra primeiro, o código depois.
 */

// --- crédito de resultado ---------------------------------------------- BR-02
export const PARTIAL_FAILURE_CREDIT = 0.5;

// --- reliability ------------------------------------------------------- BR-03
export const RELIABILITY_PRIOR_WEIGHT = 10; // m — calibrado contra o corpus real, 2026-08-27
export const RELIABILITY_MIN_CONCLUDED = 10; // piso; = m de propósito — idem

// --- momentum ---------------------------------------------------------- BR-05
export const MOMENTUM_WINDOW_DAYS = 365;
export const MOMENTUM_MIN_BASE = 6; // calibrado contra o corpus real, 2026-08-27
export const MOMENTUM_BAR_CLAMP_PCT = 100; // só layout

// --- cadence e atividade ----------------------------------------------- BR-06
export const CADENCE_WINDOW_DAYS = 365;
export const CADENCE_MONTHS = 12;
export const CADENCE_ABSOLUTE_DISPLAY_BELOW = 1.0;
export const ACTIVE_MAX_DAYS_SINCE_LAST = 365;
export const DORMANT_MAX_DAYS_SINCE_LAST = 1_825; // 5 anos

// --- escopo de operador ------------------------------------------------ BR-07
export const PROVIDER_RANKING_WINDOW_YEARS = 10;

// --- tiers de net_precision -------------------------------------------- BR-08
// ATENÇÃO: MIN = minuto, M = mês. Confundir os dois é a armadilha nº 1 do projeto.
export const NET_TIER_EXACT = ["SEC", "MIN"] as const;
export const NET_TIER_HOUR = ["HR"] as const;
export const NET_TIER_DAY = ["DAY"] as const;
export const NET_TIER_MONTH = ["M", "MONTH"] as const;
export const NET_TIER_PERIOD = ["Q1", "Q2", "Q3", "Q4", "H1", "H2"] as const;
export const NET_TIER_YEAR = ["Y", "FY"] as const;
export const LAUNCH_WINDOW_SPREAD_MIN = 60; // minutos

// --- herói ------------------------------------------------------------- BR-09
export const HERO_STATUS_ALLOWED = ["go", "tbc"] as const;
export const HERO_MAX_TIER = "day" as const;

// --- timeline ---------------------------------------------------------- BR-08
export const THIS_WEEK_LOOKBACK_DAYS = 3; // rolante, nunca date_trunc('week')
export const THIS_WEEK_LOOKAHEAD_DAYS = 7;

// --- período parcial --------------------------------------------------- BR-12
export const PARTIAL_YEAR_MIN_ELAPSED = 0.25; // calibrado contra o corpus real, 2026-08-27

// --- frescor ----------------------------------------------------------- BR-13
export const STALENESS_FRESH_MAX_HOURS = 2;
export const STALENESS_STALE_MAX_HOURS = 24;
