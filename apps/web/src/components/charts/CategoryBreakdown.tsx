import { useFormatter, useTranslations } from "next-intl";
import { cn } from "@/lib/utils";

export interface CategoryBreakdownItem {
  label: string;
  count: number;
  /** Já vem pronto do servidor (`/analytics/orbits`) ou é aritmética simples de contagens já
   * visíveis (ficha do operador) — nunca uma métrica de negócio recalculada aqui. */
  sharePct: number;
}

/**
 * Lista de barras horizontais ordenada por contagem — a distribuição por
 * órbita e por foguete do Analytics e da ficha do operador. Não é donut/
 * pizza de propósito: com ~29 tipos de órbita reais na LL2, um donut vira um
 * arco-íris ilegível; uma lista rotulada é honesta e acessível sem legenda
 * separada (regra de dataviz "legenda sempre por extenso ao lado do dado").
 *
 * Cor NUNCA varia por categoria — as únicas 4 cores cromáticas do produto são
 * os estados de resultado (design.md). Toda barra é neutra; só a fatia
 * `unknown` (BR-11, só faz sentido pra órbita) ganha o tratamento hachurado
 * em `status-unknown`.
 */
export function CategoryBreakdown({
  items,
  unknown,
  unknownLabel,
  otherLabel,
  maxRows = 10,
}: {
  items: CategoryBreakdownItem[];
  unknown?: { count: number; sharePct: number } | null;
  unknownLabel?: string;
  otherLabel: (count: number, typesCount: number, sharePct: number) => string;
  maxRows?: number;
}) {
  const t = useTranslations("charts");
  const sorted = [...items].sort((a, b) => b.count - a.count);
  const visible = sorted.slice(0, maxRows);
  const rest = sorted.slice(maxRows);
  const restCount = rest.reduce((acc, item) => acc + item.count, 0);
  const restSharePct = rest.reduce((acc, item) => acc + item.sharePct, 0);

  const rows: Array<{ label: string; count: number; sharePct: number; isUnknown: boolean }> = [
    ...visible.map((item) => ({ ...item, isUnknown: false })),
    ...(rest.length > 0
      ? [{ label: otherLabel(restCount, rest.length, restSharePct), count: restCount, sharePct: restSharePct, isUnknown: false }]
      : []),
    ...(unknown ? [{ label: unknownLabel ?? "", count: unknown.count, sharePct: unknown.sharePct, isUnknown: true }] : []),
  ];
  const maxCount = Math.max(1, ...rows.map((row) => row.count));

  return (
    <div className="flex flex-col gap-2.5">
      <p className="text-xs text-muted-foreground">{t("categoryScale")}</p>
      {rows.map((row, index) => (
        <CategoryRow key={`${row.label}:${index}`} maxCount={maxCount} row={row} />
      ))}
    </div>
  );
}

const UNKNOWN_HATCH = {
  backgroundImage:
    "repeating-linear-gradient(45deg, var(--status-unknown) 0 4px, transparent 4px 8px)",
};

function CategoryRow({
  row,
  maxCount,
}: {
  row: { label: string; count: number; sharePct: number; isUnknown: boolean };
  maxCount: number;
}) {
  const format = useFormatter();
  const widthPct = (row.count / maxCount) * 100;

  return (
    <div className="grid grid-cols-[minmax(0,1fr)_auto] items-center gap-x-3 gap-y-1.5 text-sm sm:grid-cols-[10rem_minmax(0,1fr)_7rem]">
      <span className="min-w-0 truncate text-muted-foreground" title={row.label}>
        {row.label}
      </span>
      <div aria-hidden className="col-span-2 row-start-2 h-2 overflow-hidden rounded-full bg-foreground/10 sm:col-span-1 sm:col-start-2 sm:row-start-1">
        <div
          className={cn("h-full rounded-full", !row.isUnknown && "bg-foreground/70")}
          style={{ width: `${widthPct}%`, ...(row.isUnknown ? UNKNOWN_HATCH : {}) }}
        />
      </div>
      <span className="tabular col-start-2 row-start-1 text-right text-xs text-muted-foreground sm:col-start-3">
        {format.number(row.count, "integer")} · {format.number(row.sharePct / 100, "percentOneDecimal")}
      </span>
    </div>
  );
}
