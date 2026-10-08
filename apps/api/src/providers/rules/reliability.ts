import { RELIABILITY_MIN_CONCLUDED, RELIABILITY_PRIOR_WEIGHT } from "../../intelligence/constants";
import { round1 } from "../../common/math.util";

export type ReliabilityBasis = "smoothed" | "insufficient_data";

export interface ReliabilityInput {
  /** `s` de BR-02: soma de crédito (sucesso=1, parcial=0.5, falha=0) sobre CONCLUDED. */
  successCredit: number;
  /** `n` de BR-01: |CONCLUDED| na janela de BR-07. */
  concluded: number;
}

export interface ReliabilityResult {
  reliability: number | null;
  basis: ReliabilityBasis;
}

/**
 * BR-03 — média bayesiana ponderada, encolhendo para a taxa do setor.
 * `globalSuccessCredit` (`C`) é uma FRAÇÃO 0..1, vinda de query direta sobre a
 * MESMA janela e MESMO predicado de `n` (nunca lida de uma tabela derivada
 * que ainda vai ser reescrita — ver ordem de derivação, BR-13).
 *
 * Piso de visibilidade: `concluded < 10` -> null. Prior e piso resolvem
 * problemas diferentes — ver docs/03-regras-de-negocio.md, BR-03.
 */
export function computeReliability(
  input: ReliabilityInput,
  globalSuccessCredit: number,
): ReliabilityResult {
  if (input.concluded < RELIABILITY_MIN_CONCLUDED) {
    return { reliability: null, basis: "insufficient_data" };
  }

  const n = input.concluded;
  const m = RELIABILITY_PRIOR_WEIGHT;
  const pHat = input.successCredit / n;

  const score = (n / (n + m)) * pHat * 100 + (m / (n + m)) * globalSuccessCredit * 100;

  return { reliability: round1(score), basis: "smoothed" };
}

/** BR-04 — evidência, nunca ordena. Mesma população de `computeReliability`. */
export function computeSuccessRateRaw(input: ReliabilityInput): number | null {
  if (input.concluded === 0) return null;
  return round1((input.successCredit / input.concluded) * 100);
}
