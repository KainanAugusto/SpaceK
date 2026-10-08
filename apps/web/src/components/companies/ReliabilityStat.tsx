import { useFormatter, useTranslations } from "next-intl";

/**
 * O par reliability + cru (`BR-03`/`BR-04`): `97,6%` grande, `400/410` miúdo
 * ao lado — nunca as duas como se fossem a mesma métrica (BR-04: o cru é
 * evidência, nunca ranking). Abaixo do piso (`reliability: null`) mostra
 * `Histórico insuficiente`/`Not enough flights`, itálico, sem porcentagem —
 * nunca `0%`, nunca `—` (BR-11).
 */
export function ReliabilityStat({
  reliability,
  successCount,
  decidedTotal,
  size = "md",
}: {
  reliability: number | null;
  successCount: number;
  decidedTotal: number;
  size?: "md" | "lg";
}) {
  const t = useTranslations("companies");
  const format = useFormatter();

  if (reliability === null) {
    return <span className="shrink-0 text-xs italic text-muted-foreground">{t("insufficientHistory")}</span>;
  }

  return (
    <span className="tabular flex shrink-0 items-baseline gap-2">
      <span className={size === "lg" ? "text-2xl font-medium" : "text-lg font-medium"}>
        {format.number(reliability / 100, "percentOneDecimal")}
      </span>
      <span className="text-xs text-muted-foreground">
        {format.number(successCount, "integer")}/{format.number(decidedTotal, "integer")}
      </span>
    </span>
  );
}
