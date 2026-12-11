import type { LaunchStatus } from "@/lib/api/types";

/**
 * docs/design.md, "Estado do domínio": as únicas quatro cores cromáticas do
 * produto. `go`/`tbd`/`tbc`/`hold` ainda não são resultado — todos caem em
 * `pending`. `in_flight` não tem cor própria (docs/design.md, "Pendente de decisão
 * do dono") — é texto puro, tratado à parte pelos consumidores.
 */
export type StatusColorKind = "success" | "partial" | "failure" | "pending" | "none";

export const STATUS_COLOR_KIND: Record<LaunchStatus, StatusColorKind> = {
  go: "pending",
  tbd: "pending",
  tbc: "pending",
  hold: "pending",
  in_flight: "none",
  success: "success",
  failure: "failure",
  partial_failure: "partial",
};

/** Classe Tailwind do token `--color-status-*` (globals.css) — nunca hex cru no componente. */
export const STATUS_DOT_CLASS: Record<Exclude<StatusColorKind, "none">, string> = {
  success: "bg-status-success",
  partial: "bg-status-partial",
  failure: "bg-status-failure",
  pending: "bg-status-pending",
};
