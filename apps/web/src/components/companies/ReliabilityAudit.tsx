import { useFormatter, useTranslations } from "next-intl";
import { Progress } from "@/components/ui/progress";
import { Tooltip, TooltipContent, TooltipTrigger } from "@/components/ui/tooltip";
import type { ProviderAudit, ProviderRanking } from "@/lib/api/types";

/**
 * "A aritmética à vista" (BR-03) — o diferencial do produto é explicabilidade,
 * não o score em si. Mostra os quatro insumos reais (`n`, `m`, `s`, `C`) e as
 * três barras na MESMA escala 0–100% nunca truncada: cru vs. encolhido vs. o
 * `C` do setor. O resultado final exibido é sempre `stats.reliability` — o
 * valor persistido pelo servidor — nunca um recálculo local; os termos
 * intermediários aqui são só a mesma conta em público, com os mesmos números.
 *
 * Só chamado quando `stats.reliability !== null` — operador abaixo do piso ou
 * `historical` não tem bloco de auditoria (BR-03/BR-06), decisão do chamador.
 */
export function ReliabilityAudit({ stats, audit }: { stats: ProviderRanking; audit: ProviderAudit }) {
  const t = useTranslations("companies.detail.audit");
  const format = useFormatter();

  const n = stats.decidedTotal;
  const m = audit.reliabilityM;
  const s = stats.successCredit;
  const rawPct = n > 0 ? (s / n) * 100 : 0;
  const industryPct = audit.reliabilityC * 100;

  return (
    <div className="flex flex-col gap-4">
      <div className="flex flex-wrap gap-3">
        <FormulaChip label="n" tooltip={t("n")} value={format.number(n, "integer")} />
        <FormulaChip label="m" tooltip={t("m")} value={format.number(m, "integer")} />
        <FormulaChip label="s" tooltip={t("s")} value={format.number(s, "oneDecimal")} />
        <FormulaChip label="C" tooltip={t("c")} value={format.number(audit.reliabilityC, "percentOneDecimal")} />
      </div>

      <p className="tabular text-sm text-muted-foreground">
        {t("formula", { result: format.number((stats.reliability ?? 0) / 100, "percentOneDecimal") })}
      </p>

      <div className="flex flex-col gap-2.5">
        <AuditBar label={t("raw")} value={rawPct} />
        <AuditBar emphasize label={t("shrunk")} value={stats.reliability ?? 0} />
        <AuditBar label={t("industry")} value={industryPct} />
      </div>

      <p className="text-xs text-muted-foreground">
        {t("windowSince", { date: format.dateTime(new Date(audit.windowStart), "dayMonthYear") })}
        {" · "}
        {t("computedAt", { age: format.relativeTime(new Date(audit.computedAt)) })}
      </p>
    </div>
  );
}

function FormulaChip({ label, value, tooltip }: { label: string; value: string; tooltip: string }) {
  return (
    <Tooltip>
      <TooltipTrigger asChild>
        <span className="tabular flex items-baseline gap-1.5 rounded-md border border-border px-2.5 py-1 text-sm">
          <span className="font-semibold">{label}</span>
          <span className="text-muted-foreground">{value}</span>
        </span>
      </TooltipTrigger>
      <TooltipContent>{tooltip}</TooltipContent>
    </Tooltip>
  );
}

function AuditBar({ label, value, emphasize }: { label: string; value: number; emphasize?: boolean }) {
  const format = useFormatter();
  return (
    <div className="flex items-center gap-3 text-sm">
      <span className={emphasize ? "w-28 shrink-0 font-medium" : "w-28 shrink-0 text-muted-foreground"}>
        {label}
      </span>
      <Progress className="flex-1" value={value} />
      <span className="tabular w-16 shrink-0 text-right text-xs text-muted-foreground">
        {format.number(value / 100, "percentOneDecimal")}
      </span>
    </div>
  );
}
