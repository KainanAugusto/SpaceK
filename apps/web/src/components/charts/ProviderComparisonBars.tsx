import { useFormatter, useTranslations } from "next-intl";

export interface ProviderComparisonItem {
  name: string;
  reliability: number | null;
  successCount: number;
  decidedTotal: number;
}

/**
 * Comparação de reliability entre operadores — escala 0–100%, **nunca
 * truncada** (BR-03: a compressão em ~90–99% é a informação, não um defeito
 * a corrigir esticando o eixo). O efeito visual é deliberado: a maioria das
 * barras fica quase do mesmo tamanho, quase cheia — e a pequena diferença
 * entre elas é exatamente o que o produto vende.
 *
 * Operadores sem score (`BR-11`) vão pra um grupo separado, sem barra —
 * nunca `0%`.
 */
export function ProviderComparisonBars({
  items,
  insufficientLabel,
}: {
  items: ProviderComparisonItem[];
  insufficientLabel: string;
}) {
  const format = useFormatter();
  const t = useTranslations("charts");
  const scored = items
    .filter((item) => item.reliability !== null)
    .sort((a, b) => (b.reliability ?? 0) - (a.reliability ?? 0));
  const unscored = items.filter((item) => item.reliability === null);

  return (
    <div className="flex flex-col gap-2.5">
      <p className="text-xs text-muted-foreground">{t("reliabilityScale", { min: format.number(0, { style: "percent" }), max: format.number(1, { style: "percent" }) })}</p>
      {scored.map((item) => (
        <ScoredRow item={item} key={item.name} />
      ))}
      {unscored.length > 0 ? (
        <div className="flex flex-col gap-1 border-t border-border pt-2">
          {unscored.map((item) => (
            <div className="flex flex-wrap items-center justify-between gap-x-3 gap-y-1 text-sm" key={item.name}>
              <span className="min-w-0 text-muted-foreground">{item.name}</span>
              <span className="text-xs italic text-muted-foreground">{insufficientLabel}</span>
            </div>
          ))}
        </div>
      ) : null}
    </div>
  );
}

function ScoredRow({ item }: { item: ProviderComparisonItem }) {
  const format = useFormatter();
  const reliability = item.reliability ?? 0;

  return (
    <div className="grid grid-cols-[minmax(0,1fr)_auto] items-center gap-x-3 gap-y-1.5 text-sm sm:grid-cols-[9rem_minmax(0,1fr)_8rem]">
      <span className="min-w-0 truncate" title={item.name}>
        {item.name}
      </span>
      <div aria-hidden className="col-span-2 row-start-2 h-2 overflow-hidden rounded-full bg-foreground/10 sm:col-span-1 sm:col-start-2 sm:row-start-1">
        <div className="h-full rounded-full bg-foreground/70" style={{ width: `${reliability}%` }} />
      </div>
      <span className="tabular col-start-2 row-start-1 text-right text-xs text-muted-foreground sm:col-start-3">
        {format.number(item.successCount, "integer")}/{format.number(item.decidedTotal, "integer")} · {format.number(reliability / 100, "percentOneDecimal")}
      </span>
    </div>
  );
}
