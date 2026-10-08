export interface Coverage {
  launchCount: number;
  expectedCount: number | null;
  fromNet: string | null;
  toNet: string | null;
  isComplete: boolean;
}

/**
 * BR-13 — cobertura do corpus local contra o que a LL2 declara ter.
 *
 * `isComplete` exige as duas coisas: o backfill ter terminado E o drift estar
 * dentro da tolerância. Backfill concluído com drift não é cobertura completa —
 * é cobertura que perdeu linha, e a diferença importa para o banner da UI.
 */
export function computeCoverage(input: {
  launchCount: number;
  expectedCount: number | null;
  fromNet: Date | null;
  toNet: Date | null;
  backfillCompletedAt: Date | null;
  driftTolerance?: number;
}): Coverage {
  const tolerance = input.driftTolerance ?? 0;

  const backfillDone = input.backfillCompletedAt !== null;
  const driftOk =
    input.expectedCount === null
      ? false // sem sonda de referência não se afirma cobertura completa
      : Math.abs(input.expectedCount - input.launchCount) <= tolerance;

  return {
    launchCount: input.launchCount,
    expectedCount: input.expectedCount,
    fromNet: input.fromNet?.toISOString() ?? null,
    toNet: input.toNet?.toISOString() ?? null,
    isComplete: backfillDone && driftOk,
  };
}
