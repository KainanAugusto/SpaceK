import { STALENESS_FRESH_MAX_HOURS, STALENESS_STALE_MAX_HOURS } from "../../intelligence/constants";

export type Staleness = "fresh" | "stale" | "critical";

const MS_PER_HOUR = 3_600_000;

/**
 * BR-13 — classifica o frescor do dado a partir do último upsert bem-sucedido.
 *
 * Função pura: `now` entra como parâmetro. Regra que chama Date.now() internamente
 * não tem teste com números fixos.
 *
 * Nunca houve upsert -> `critical`. Banco vazio é o caso mais velho possível, não
 * o mais novo — e a UI tem que dizer isso desde o primeiro deploy.
 */
export function classifyStaleness(lastSuccessfulUpsertAt: Date | null, now: Date): Staleness {
  if (lastSuccessfulUpsertAt === null) return "critical";

  const hours = (now.getTime() - lastSuccessfulUpsertAt.getTime()) / MS_PER_HOUR;

  if (hours < STALENESS_FRESH_MAX_HOURS) return "fresh";
  if (hours < STALENESS_STALE_MAX_HOURS) return "stale";
  return "critical";
}
