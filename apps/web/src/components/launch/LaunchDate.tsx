import { useFormatter, useTranslations } from "next-intl";
import { formatWindowText } from "@/components/countdown/countdown-format";
import { cn } from "@/lib/utils";
import type { CountdownMode, NetPrecision } from "@/lib/api/types";

/**
 * A coluna de data de uma listagem — BR-08 sem tick. Reutiliza o mesmo texto
 * do modo `window` do contador (`formatWindowText`) para nunca ter dois
 * lugares dizendo coisas diferentes sobre a mesma precisão: `2026 (TBD)`
 * aqui é a mesma frase que apareceria no herói se este lançamento virasse
 * `next`. Tier `exact`/`hour`/`day` já tem data específica — mostra normal,
 * sem inventar hora onde só há dia.
 */
export function LaunchDate({
  net,
  countdownMode,
  netPrecision,
  className,
}: {
  net: string;
  countdownMode: CountdownMode;
  netPrecision: NetPrecision;
  className?: string;
}) {
  const t = useTranslations("countdown");
  const format = useFormatter();

  const text =
    countdownMode === "window"
      ? formatWindowText(t, format.dateTime, netPrecision, net)
      : format.dateTime(new Date(net), "dayMonthYear");

  return <span className={cn("tabular", className)}>{text}</span>;
}
