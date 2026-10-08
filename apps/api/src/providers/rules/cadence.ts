import type { ActivityState } from "@prisma/client";
import {
  ACTIVE_MAX_DAYS_SINCE_LAST,
  CADENCE_MONTHS,
  DORMANT_MAX_DAYS_SINCE_LAST,
} from "../../intelligence/constants";

const MS_PER_DAY = 86_400_000;

/**
 * BR-06 — estado por classificação, não por caso especial. `lastAttemptedNet`
 * é ALL-TIME (não recortado pela janela de 10 anos de BR-07): um operador que
 * voou há 6 anos precisa aparecer como `dormant`/`historical` de verdade, não
 * ficar preso ao recorte de ranking.
 *
 * `null` (nunca uma linha `ATTEMPTED`) cai em `historical` — simplificação
 * deliberada: um operador sem nenhum voo tentado não tem cadência para
 * mostrar de qualquer forma, e não há um quarto estado documentado para isso.
 */
export function computeActivityState(lastAttemptedNet: Date | null, now: Date): ActivityState {
  if (lastAttemptedNet === null) return "historical";

  const daysSinceLast = (now.getTime() - lastAttemptedNet.getTime()) / MS_PER_DAY;

  if (daysSinceLast <= ACTIVE_MAX_DAYS_SINCE_LAST) return "active";
  if (daysSinceLast <= DORMANT_MAX_DAYS_SINCE_LAST) return "dormant";
  return "historical";
}

/**
 * `null` para todo estado que não seja `active` — `dormant`/`historical`
 * mostram contagem + ano de pico na ficha (`peakYear`/`peakYearCount`), nunca
 * uma média mensal. `trailing365=0` também é `null`: um operador `active` por
 * construção tem `trailing365 >= 1` (é de lá que "recente" vem), então esse
 * ramo é defensivo, não esperado.
 */
export function computeCadence(activityState: ActivityState, trailing365: number): number | null {
  if (activityState !== "active") return null;
  if (trailing365 === 0) return null;
  return trailing365 / CADENCE_MONTHS;
}
