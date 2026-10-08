import { cn } from "@/lib/utils";
import { useFormatter, useTranslations } from "next-intl";

const CHART_HEIGHT_PX = 160;
const GRIDLINES = [0, 1, 2, 3, 4];

/**
 * Shape mínimo comum a `Overview.years`, `AnalyticsYears.years` e
 * `ProviderDetail.launchesPerYear` — os três consumidores deste primitivo.
 * `isPartialYear` é opcional porque nem toda origem marca o ano corrente
 * (a ficha do operador não manda esse flag); sem ele, nenhuma barra recebe o
 * tratamento tracejado — omissão honesta, não um `false` inventado.
 */
export interface YearBarDatum {
  year: number;
  total: number;
  successCount: number;
  failureCount: number;
  partialFailureCount: number;
  isPartialYear?: boolean;
}

/**
 * Barra empilhada por ano — extraído de `home/YearsChart.tsx` (Fase 6.3) para
 * ser reusado pela ficha do operador e pelo Analytics sem duplicar a lógica
 * de escala/hachura/grade. Page-specific legends arrive as props;
 * axis units and accessible summaries use the shared charts messages.
 *
 * Eixo Y nunca truncado (regra 1 de honestidade de dataviz, docs/06): a régua
 * é o maior `total` entre os anos visíveis.
 */
export function StackedYearBars({
  years,
  legend,
  partialLabel,
  highlightRange,
}: {
  years: YearBarDatum[];
  legend: { success: string; partial: string; failure: string; pending: string };
  partialLabel: string;
  /** Scrollytelling do Analytics — anos fora do intervalo ativo ficam esmaecidos. `null`/ausente = todos no brilho normal. */
  highlightRange?: { from: number; to: number } | null;
}) {
  const format = useFormatter();
  const t = useTranslations("charts");
  const maxTotal = Math.max(1, ...years.map((y) => y.total));

  return (
    <div>
      <div className="mb-3 flex flex-wrap gap-x-4 gap-y-1 text-xs text-muted-foreground">
        <Legend colorClass="bg-status-success" label={legend.success} />
        <Legend colorClass="bg-status-partial" label={legend.partial} />
        <Legend colorClass="bg-status-failure" label={legend.failure} />
        <Legend colorClass="bg-status-pending" label={legend.pending} />
      </div>

      <p className="mb-2 text-xs text-muted-foreground">{t("launches")}</p>
      <div className="flex min-w-0 gap-2">
        <div aria-hidden className="tabular mt-6 flex w-9 shrink-0 flex-col justify-between text-right text-[10px] text-muted-foreground" style={{ height: CHART_HEIGHT_PX }}>
          {[maxTotal, maxTotal / 2, 0].map((value) => <span key={value}>{format.number(value, { maximumFractionDigits: 1 })}</span>)}
        </div>
        <div className="min-w-0 flex-1 overflow-x-auto pb-1">
        <div className="relative pt-6" style={{ height: CHART_HEIGHT_PX + 24, minWidth: years.length * 40 }}>
          <div aria-hidden className="absolute inset-x-0 bottom-0 top-6 flex flex-col justify-between">
            {GRIDLINES.map((line) => (
              <div className="border-t border-border/50" key={line} />
            ))}
          </div>

          <div className="relative flex h-full items-end gap-1">
            {years.map((year) => (
              <YearBar
                dimmed={Boolean(highlightRange) && (year.year < highlightRange!.from || year.year > highlightRange!.to)}
                key={year.year}
                maxTotal={maxTotal}
                partialLabel={partialLabel}
                year={year}
              />
            ))}
          </div>
        </div>

        <div className="mt-1 flex gap-1" style={{ minWidth: years.length * 40 }}>
          {years.map((year) => (
            <div className="tabular flex-1 text-center text-[10px] text-muted-foreground" key={year.year}>
              {year.year}
            </div>
          ))}
        </div>
        </div>
      </div>
      <p className="mt-1 text-right text-xs text-muted-foreground">{t("year")}</p>
    </div>
  );
}

function YearBar({
  year,
  maxTotal,
  partialLabel,
  dimmed,
}: {
  year: YearBarDatum;
  maxTotal: number;
  partialLabel: string;
  dimmed?: boolean;
}) {
  const t = useTranslations("charts");
  const scale = (count: number) => (count / maxTotal) * CHART_HEIGHT_PX;

  // `total` inclui UPCOMING dentro do ano (BR-01) — no ano corrente, o que
  // sobra de success/partial/failure é lançamento ainda não decidido, não
  // dado ausente. `status-pending`, nunca `status-unknown` (BR-11).
  const pending = Math.max(
    0,
    year.total - year.successCount - year.partialFailureCount - year.failureCount,
  );

  const segments = [
    { count: pending, className: "bg-status-pending" },
    { count: year.failureCount, className: "bg-status-failure" },
    { count: year.partialFailureCount, className: "bg-status-partial" },
    { count: year.successCount, className: "bg-status-success" },
  ].filter((segment) => segment.count > 0);

  return (
    <div
      className={cn("flex flex-1 flex-col items-center transition-opacity", dimmed && "opacity-25")}
      title={t("yearSummary", { year: year.year, total: year.total, success: year.successCount, partial: year.partialFailureCount, failure: year.failureCount, pending })}
    >
      {year.isPartialYear ? (
        <span className="mb-1 whitespace-nowrap text-[9px] uppercase tracking-wider text-muted-foreground">
          {partialLabel}
        </span>
      ) : null}
      <div
        className={cn(
          "flex w-full flex-col",
          year.isPartialYear && "outline outline-1 outline-dashed outline-offset-1 outline-foreground/50",
        )}
        style={{ height: scale(year.total) }}
      >
        {segments.map((segment, index) => (
          <div className={segment.className} key={index} style={{ height: scale(segment.count) }} />
        ))}
      </div>
      <span className="sr-only">{t("yearSummary", { year: year.year, total: year.total, success: year.successCount, partial: year.partialFailureCount, failure: year.failureCount, pending })}</span>
    </div>
  );
}

function Legend({ colorClass, label }: { colorClass: string; label: string }) {
  return (
    <span className="inline-flex items-center gap-1.5">
      <span aria-hidden className={cn("size-2 rounded-full", colorClass)} />
      {label}
    </span>
  );
}
