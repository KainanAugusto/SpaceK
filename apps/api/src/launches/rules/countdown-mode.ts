import type { NetPrecision } from "@prisma/client";
import { LAUNCH_WINDOW_SPREAD_MIN } from "../../intelligence/constants";

/**
 * BR-08 — o que a tela pode honestamente prometer sobre uma data futura.
 * Calculado no servidor de propósito: se o frontend derivasse o modo a partir
 * de `netPrecision` por conta, um lançamento de precisão anual acabaria
 * tickando segundos num componente e mostrando intervalo em outro.
 */
export type CountdownMode = "exact" | "hour" | "day" | "window";

/**
 * Ranking de grosseria da precisão — 0 é o mais fino. Usado pelo herói
 * (BR-09) para comparar "essa precisão é boa o bastante" sem repetir a
 * tabela de tiers em outro arquivo.
 */
const TIER_RANK: Record<NetPrecision, number> = {
  second: 0,
  minute: 0,
  hour: 1,
  day: 2,
  month: 3,
  quarter_1: 3,
  quarter_2: 3,
  quarter_3: 3,
  quarter_4: 3,
  half_1: 3,
  half_2: 3,
  year: 4,
  unknown: 5,
};

export const TIER_DAY = TIER_RANK.day;
export const TIER_MONTH = TIER_RANK.month;

export function tierRank(precision: NetPrecision): number {
  return TIER_RANK[precision];
}

export function computeCountdownMode(precision: NetPrecision): CountdownMode {
  switch (precision) {
    case "second":
    case "minute":
      return "exact";
    case "hour":
      return "hour";
    case "day":
      return "day";
    default:
      return "window";
  }
}

/**
 * Tier `exact`/`hour` com janela maior que 60 min: mostrar a janela ao lado
 * do contador. Contador ao segundo sobre uma janela de duas horas é preciso
 * sobre a coisa errada.
 */
export function shouldShowWindow(
  precision: NetPrecision,
  windowStart: Date | null,
  windowEnd: Date | null,
): boolean {
  if (tierRank(precision) > TIER_RANK.hour) return false;
  if (!windowStart || !windowEnd) return false;
  const spreadMinutes = (windowEnd.getTime() - windowStart.getTime()) / 60_000;
  return spreadMinutes > LAUNCH_WINDOW_SPREAD_MIN;
}
