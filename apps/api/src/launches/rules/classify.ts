import type { LaunchStatus } from "@prisma/client";

/**
 * BR-01 — o predicado que toda outra regra consome. `status` e `net`
 * precisam concordar; nenhum dos dois é confiável isolado. Pura: `now` entra
 * como parâmetro.
 */

const ATTEMPTED_STATUSES: readonly LaunchStatus[] = ["success", "failure", "in_flight", "partial_failure"];
const CONCLUDED_STATUSES: readonly LaunchStatus[] = ["success", "failure", "partial_failure"];
const UPCOMING_STATUSES: readonly LaunchStatus[] = ["go", "tbd", "tbc", "hold"];

export interface LaunchClassification {
  attempted: boolean;
  concluded: boolean;
  upcoming: boolean;
  /** `status` e `net` discordam — fora de todo derivado. Contado em dataHealth. */
  orphan: boolean;
  /** `net` já passou mas o status ainda não foi resolvido — nunca renderiza como falha. */
  isAwaitingResult: boolean;
}

export function classifyLaunch(
  status: LaunchStatus,
  net: Date,
  now: Date,
): LaunchClassification {
  const netHasPassed = net < now;

  const attempted = ATTEMPTED_STATUSES.includes(status) && netHasPassed;
  const concluded = CONCLUDED_STATUSES.includes(status) && netHasPassed;
  const upcoming = UPCOMING_STATUSES.includes(status) && !netHasPassed;
  const orphan = !attempted && !upcoming;

  // Subconjunto do órfão: status ainda não resolvido, mas o net já passou.
  // Ver BR-01 — nunca renderiza como falha enquanto a LL2 não atualizar.
  const isAwaitingResult = UPCOMING_STATUSES.includes(status) && netHasPassed;

  return { attempted, concluded, upcoming, orphan, isAwaitingResult };
}
