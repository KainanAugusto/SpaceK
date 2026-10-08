import { useTranslations } from "next-intl";
import { Link } from "@/i18n/navigation";
import { SectionCard } from "./SectionCard";
import { MomentumIndicator } from "@/components/companies/MomentumIndicator";
import { ReliabilityStat } from "@/components/companies/ReliabilityStat";
import type { OverviewProvider } from "@/lib/api/types";

/**
 * "Top operadores" — 10 por atividade (`/overview` já ordena, sort=activity).
 * Reliability abaixo do piso nunca vira `0%` (`BR-11`, `BR-03`); momentum
 * abaixo do piso é omitido, nunca `0%` (`BR-05`). `ReliabilityStat`/
 * `MomentumIndicator` são compartilhados com o ranking de Companies (Fase 7).
 */
export function TopProviders({ providers }: { providers: OverviewProvider[] }) {
  const t = useTranslations("home.topProviders");

  return (
    <SectionCard title={t("title")}>
      <ol className="flex flex-col divide-y divide-border">
        {providers.map((entry, index) => (
          <li className="grid grid-cols-[1.25rem_minmax(0,1fr)] items-center gap-x-3 gap-y-2 py-3 sm:flex" key={entry.provider.id}>
            <span className="tabular w-5 shrink-0 text-sm text-muted-foreground">{index + 1}</span>

            <Link
              className="min-w-0 flex-1 truncate text-sm font-medium hover:underline focus-visible:underline"
              href={`/companies/${entry.provider.slug}`}
            >
              {entry.provider.name}
            </Link>

            <div className="col-start-2 flex flex-wrap items-center gap-4 sm:ml-auto sm:shrink-0">
            <ReliabilityStat
              decidedTotal={entry.decidedTotal}
              reliability={entry.reliability}
              successCount={entry.successCount}
            />

            <MomentumIndicator momentum={entry.momentum} />
            </div>
          </li>
        ))}
      </ol>
    </SectionCard>
  );
}
