export type HeroStep = 0 | 1 | 2 | 3 | 4;

export interface HeroResult<T> {
  launch: T;
  step: HeroStep;
  isFallbackToPast: boolean;
}

export interface HeroCandidates<T> {
  /** status=in_flight — vence tudo, sem contador. */
  inFlight: T | null;
  /** status∈{go,tbc}, tier ≤ day, menor net. */
  exactOrDay: T | null;
  /** status∈{go,tbc}, tier ≤ month, menor net. */
  throughMonth: T | null;
  /** qualquer upcoming, menor net. */
  anyUpcoming: T | null;
  /** último concluído — só usado se nada upcoming existir. */
  lastConcluded: T | null;
}

/**
 * BR-09 — a cadeia de fallback do herói. Pura: recebe o resultado de cada
 * degrau já buscado por consultas específicas (não faz query, não conhece
 * Prisma) e escolhe o primeiro que existir, nunca um herói vazio.
 *
 * As consultas em si vivem em `launches.repository.ts` — cinco lookups
 * pequenos e específicos, não "buscar tudo e filtrar em memória". Ver
 * docs/03-regras-de-negocio.md, BR-09: "é uma query, não um job".
 */
export function selectHero<T>(candidates: HeroCandidates<T>): HeroResult<T> | null {
  if (candidates.inFlight) {
    return { launch: candidates.inFlight, step: 0, isFallbackToPast: false };
  }
  if (candidates.exactOrDay) {
    return { launch: candidates.exactOrDay, step: 1, isFallbackToPast: false };
  }
  if (candidates.throughMonth) {
    return { launch: candidates.throughMonth, step: 2, isFallbackToPast: false };
  }
  if (candidates.anyUpcoming) {
    return { launch: candidates.anyUpcoming, step: 3, isFallbackToPast: false };
  }
  if (candidates.lastConcluded) {
    return { launch: candidates.lastConcluded, step: 4, isFallbackToPast: true };
  }
  return null;
}
