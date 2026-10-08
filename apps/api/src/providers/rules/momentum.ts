import { MOMENTUM_MIN_BASE } from "../../intelligence/constants";

/**
 * BR-05 — direção, não qualidade. Piso só no DENOMINADOR: `base=8,atual=0`
 * devolve -1.0 (-100%), que é real e é a informação mais importante que a
 * métrica dá. `base<6` -> null, linha oculta. `base=0` -> null, nunca
 * `+Infinity`.
 *
 * Argumento de granularidade (por que o piso existe): com base B, momentum só
 * assume valores k/B-1 — resolução 1/B. Para -4% ser possível é preciso
 * B>=25. Sem o piso, bases pequenas produzem "tendências" que não existem no
 * reticulado.
 */
export function computeMomentum(trailing365: number, previous365: number): number | null {
  if (previous365 < MOMENTUM_MIN_BASE) return null;
  if (previous365 === 0) return null; // defensivo — MOMENTUM_MIN_BASE já é > 0
  return (trailing365 - previous365) / previous365;
}
