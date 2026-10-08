import type { ReactNode } from "react";
import { useTranslations } from "next-intl";
import { ProviderRankingCard, ProviderRankingTableRow } from "./ProviderRankingRow";
import { PAGE_SIZE } from "@/app/[locale]/companies/filters";
import type { ProviderRanking } from "@/lib/api/types";

export function CompanyList({ items, page, locale }: { items: ProviderRanking[]; page: number; locale: string }) {
  const t = useTranslations("companies.table");

  return (
    <>
      <div className="hidden overflow-x-auto md:block">
        <table className="w-full border-collapse text-sm">
          <thead>
            <tr className="border-b border-border text-left">
              <Th>{t("rank")}</Th>
              <Th>{t("name")}</Th>
              <Th>{t("activity")}</Th>
              <Th>{t("reliability")}</Th>
              <Th>{t("momentum")}</Th>
              <Th>{t("cadence")}</Th>
            </tr>
          </thead>
          <tbody>
            {items.map((entry, index) => (
              <ProviderRankingTableRow
                entry={entry}
                key={entry.provider.id}
                locale={locale}
                rank={(page - 1) * PAGE_SIZE + index + 1}
              />
            ))}
          </tbody>
        </table>
      </div>

      <ul className="flex flex-col gap-3 md:hidden">
        {items.map((entry) => (
          <ProviderRankingCard entry={entry} key={entry.provider.id} locale={locale} />
        ))}
      </ul>
    </>
  );
}

function Th({ children }: { children: ReactNode }) {
  return (
    <th className="py-2 pr-4 text-xs font-semibold uppercase tracking-wider text-muted-foreground">
      {children}
    </th>
  );
}
