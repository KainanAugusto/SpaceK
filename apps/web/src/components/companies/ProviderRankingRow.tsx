import { useTranslations } from "next-intl";
import { CadenceStat } from "./CadenceStat";
import { MomentumIndicator } from "./MomentumIndicator";
import { ReliabilityStat } from "./ReliabilityStat";
import { Link } from "@/i18n/navigation";
import { formatCountry } from "@/lib/format/country";
import type { ProviderRanking } from "@/lib/api/types";

/**
 * `<tr>` e `<li>` do mesmo operador são dois COMPONENTES distintos, não um
 * Fragment com os dois — um `<tr>` dentro de `<tbody>` e um `<li>` dentro de
 * `<ul>`, cada um chamado só no container certo (mesmo padrão de
 * `LaunchTable.tsx`). Um Fragment com ambos quebra o HTML (e a hidratação)
 * porque o navegador não aceita `<li>` como filho de `<tbody>` nem `<tr>`
 * como filho de `<ul>`, não importa o `hidden`/`md:` puramente visual.
 */

export function ProviderRankingTableRow({
  entry,
  rank,
  locale,
}: {
  entry: ProviderRanking;
  rank: number;
  locale: string;
}) {
  const t = useTranslations("companies");
  const country = entry.provider.countryCodes.map((code) => formatCountry(code, locale)).join(", ");

  return (
    <tr className="border-b border-border/50 hover:bg-foreground/[0.03]">
      <td className="tabular py-2.5 pr-4 text-sm text-muted-foreground">{rank}</td>
      <td className="py-2.5 pr-4">
        <Link
          className="font-medium hover:underline focus-visible:underline"
          href={`/companies/${entry.provider.slug}`}
        >
          {entry.provider.name}
        </Link>
        <p className="text-xs text-muted-foreground">{country}</p>
      </td>
      <td className="py-2.5 pr-4 text-xs text-muted-foreground">
        {t("activity.flown", { count: entry.decidedTotal })}
        {entry.pendingCount > 0 ? <> · {t("activity.planned", { count: entry.pendingCount })}</> : null}
      </td>
      <td className="py-2.5 pr-4">
        <ReliabilityStat
          decidedTotal={entry.decidedTotal}
          reliability={entry.reliability}
          successCount={entry.successCount}
        />
      </td>
      <td className="py-2.5 pr-4">
        <MomentumIndicator momentum={entry.momentum} />
      </td>
      <td className="py-2.5">
        <CadenceStat stats={entry} />
      </td>
    </tr>
  );
}

export function ProviderRankingCard({
  entry,
  locale,
}: {
  entry: ProviderRanking;
  locale: string;
}) {
  const t = useTranslations("companies");
  const country = entry.provider.countryCodes.map((code) => formatCountry(code, locale)).join(", ");

  return (
    <li className="list-none rounded-md border border-border p-3">
      <Link className="flex flex-col gap-2" href={`/companies/${entry.provider.slug}`}>
        <div className="flex flex-col items-start justify-between gap-2 sm:flex-row">
          <div className="min-w-0">
            <p className="font-medium">{entry.provider.name}</p>
            <p className="text-xs text-muted-foreground">{country}</p>
          </div>
          <ReliabilityStat
            decidedTotal={entry.decidedTotal}
            reliability={entry.reliability}
            successCount={entry.successCount}
          />
        </div>
        <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-muted-foreground">
          <span>
            {t("activity.flown", { count: entry.decidedTotal })}
            {entry.pendingCount > 0 ? <> · {t("activity.planned", { count: entry.pendingCount })}</> : null}
          </span>
          <div className="flex items-center gap-3">
            <CadenceStat stats={entry} />
            <MomentumIndicator momentum={entry.momentum} />
          </div>
        </div>
      </Link>
    </li>
  );
}
