import type { CountdownMode, NetPrecision } from "@/lib/api/types";

/** BR-08, regra 3: tier ≤ hour e janela > 60 min → mostrar a janela ao lado do contador. */
export const LAUNCH_WINDOW_SPREAD_MIN = 60;

export interface RemainingParts {
  days: number;
  hours: number;
  minutes: number;
  seconds: number;
}

/** Nunca negativo — `net` passado vira `null`, e o chamador troca para "janela aberta". */
export function remainingParts(net: string, nowMs: number): RemainingParts | null {
  const totalMs = new Date(net).getTime() - nowMs;
  if (!Number.isFinite(totalMs) || totalMs <= 0) return null;

  const totalSeconds = Math.floor(totalMs / 1000);
  return {
    days: Math.floor(totalSeconds / 86_400),
    hours: Math.floor((totalSeconds % 86_400) / 3_600),
    minutes: Math.floor((totalSeconds % 3_600) / 60),
    seconds: totalSeconds % 60,
  };
}

function pad2(value: number): string {
  return value.toString().padStart(2, "0");
}

/** `countdownMode: "exact"` — relógio `HH:MM:SS`, com dias na frente quando ≥ 1 dia. */
export function formatExact(parts: RemainingParts): string {
  const clock = `${pad2(parts.hours)}:${pad2(parts.minutes)}:${pad2(parts.seconds)}`;
  return parts.days > 0 ? `${parts.days}d ${clock}` : clock;
}

/** `countdownMode: "hour"` — resolução de minuto, sem segundos: `2d 04h 21m`. */
export function formatHour(parts: RemainingParts): string {
  const hm = `${pad2(parts.hours)}h ${pad2(parts.minutes)}m`;
  return parts.days > 0 ? `${parts.days}d ${hm}` : hm;
}

export type WindowLabelKind = "month" | "quarter" | "half" | "year" | "unknown";

export interface WindowLabel {
  kind: WindowLabelKind;
  year: number | null;
  ordinal: number | null;
}

/**
 * `countdownMode: "window"` cobre quatro tiers de `netPrecision` (BR-08) com
 * textos diferentes — o componente não deriva o MODO de `netPrecision` (isso
 * é decisão do servidor), só escolhe qual FRASE estática mostrar dentro do
 * modo estático que o servidor já mandou.
 */
export function resolveWindowLabel(netPrecision: NetPrecision, net: string): WindowLabel {
  const year = new Date(net).getUTCFullYear();

  switch (netPrecision) {
    case "month":
      return { kind: "month", year, ordinal: null };
    case "quarter_1":
      return { kind: "quarter", year, ordinal: 1 };
    case "quarter_2":
      return { kind: "quarter", year, ordinal: 2 };
    case "quarter_3":
      return { kind: "quarter", year, ordinal: 3 };
    case "quarter_4":
      return { kind: "quarter", year, ordinal: 4 };
    case "half_1":
      return { kind: "half", year, ordinal: 1 };
    case "half_2":
      return { kind: "half", year, ordinal: 2 };
    case "year":
      return { kind: "year", year, ordinal: null };
    default:
      return { kind: "unknown", year: null, ordinal: null };
  }
}

/** Só faz sentido perguntar para `exact`/`hour` — os únicos modos que ticam. */
export function isTickingMode(mode: CountdownMode): boolean {
  return mode === "exact" || mode === "hour";
}

/**
 * Texto ESTÁTICO para `countdownMode: "window"` — mesma frase em qualquer
 * superfície que precise dela (o contador do herói e a coluna de data de
 * `/launches`), para nunca ter dois lugares dizendo "2026" e "2026 (TBD)"
 * para o mesmo lançamento. `t`/`dateTime` já vêm presos ao namespace
 * `countdown` — a função em si não sabe nada de i18n além do contrato.
 */
export function formatWindowText(
  t: (key: string, values?: Record<string, string | number | Date>) => string,
  dateTime: (date: Date, format?: string) => string,
  netPrecision: NetPrecision,
  net: string,
): string {
  const label = resolveWindowLabel(netPrecision, net);
  switch (label.kind) {
    case "month":
      return dateTime(new Date(net), "monthYear");
    case "quarter":
      return t("quarter", { q: label.ordinal ?? 0, year: label.year ?? 0 });
    case "half":
      return t("half", { h: label.ordinal ?? 0, year: label.year ?? 0 });
    case "year":
      return t("yearTbd", { year: label.year ?? 0 });
    default:
      return t("unknown");
  }
}
