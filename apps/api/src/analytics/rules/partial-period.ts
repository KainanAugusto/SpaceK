import { PARTIAL_YEAR_MIN_ELAPSED } from "../../intelligence/constants";

/**
 * BR-12 — o ano corrente é parcial; comparar sua barra com um ano fechado
 * sugere colapso do setor em janeiro. Pura: `now` entra como parâmetro.
 */

function isLeapYear(year: number): boolean {
  return (year % 4 === 0 && year % 100 !== 0) || year % 400 === 0;
}

function daysInYearUTC(year: number): number {
  return isLeapYear(year) ? 366 : 365;
}

/** Dia do ano em UTC, 1-indexado (1 de janeiro = 1). */
function dayOfYearUTC(date: Date): number {
  const startOfYear = Date.UTC(date.getUTCFullYear(), 0, 1);
  const today = Date.UTC(date.getUTCFullYear(), date.getUTCMonth(), date.getUTCDate());
  return Math.floor((today - startOfYear) / 86_400_000) + 1;
}

export interface PartialPeriodResult {
  /** Só o ano corrente é parcial — todo ano fechado (passado) está 100% elapsed. */
  isPartialYear: boolean;
  elapsed: number;
}

export function computePartialPeriod(year: number, now: Date): PartialPeriodResult {
  if (year !== now.getUTCFullYear()) {
    return { isPartialYear: false, elapsed: 1 };
  }
  return { isPartialYear: true, elapsed: dayOfYearUTC(now) / daysInYearUTC(year) };
}

/**
 * `elapsed < PARTIAL_YEAR_MIN_ELAPSED (0.25)` -> `null`, nunca uma projeção
 * absurda. 15 de janeiro com 8 lançamentos projetaria `195` sem a guarda.
 */
export function computeProjectedTotal(countYearToDate: number, elapsed: number): number | null {
  if (elapsed < PARTIAL_YEAR_MIN_ELAPSED) return null;
  return Math.round(countYearToDate / elapsed);
}
