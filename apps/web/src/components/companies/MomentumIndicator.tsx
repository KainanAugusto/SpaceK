import { ArrowDown, ArrowUp, Minus } from "lucide-react";
import { useFormatter, useTranslations } from "next-intl";
import { cn } from "@/lib/utils";

/**
 * Seta de direção + percentual inteiro (BR-05). Compartilhado entre a Home
 * (`TopProviders`) e o ranking de Companies — extraído nesta fase para não
 * duplicar a mesma regra em dois arquivos.
 *
 * `momentum === null` (base < 6, piso do denominador) → linha **oculta**,
 * nunca `0%`. `momentum === 0` é valor real e aparece como `0%`.
 */
export function MomentumIndicator({ momentum }: { momentum: number | null }) {
  const format = useFormatter();
  const t = useTranslations("companies");

  if (momentum === null) return <span className="w-14 shrink-0" aria-hidden />;

  const Icon = momentum > 0 ? ArrowUp : momentum < 0 ? ArrowDown : Minus;

  return (
    <span
      aria-label={t("momentumLabel", { value: format.number(momentum, "signedPercent") })}
      className={cn("tabular flex w-14 shrink-0 items-center justify-end gap-1 text-xs")}
    >
      <Icon aria-hidden className="size-3" />
      {format.number(momentum, "signedPercent")}
    </span>
  );
}
