import type { ReactNode } from "react";
import { useTranslations } from "next-intl";
import { LaunchDate } from "@/components/launch/LaunchDate";
import { StatusPip } from "@/components/launch/StatusPip";
import { Link } from "@/i18n/navigation";
import { formatCountry } from "@/lib/format/country";
import type { LaunchListItem } from "@/lib/api/types";

/**
 * 360–767 px vira lista de cards (docs/design.md, "Grid e layout"); ambas as
 * árvores ficam no DOM e a visibilidade troca por CSS — sem duplicar
 * request, sem JS extra para decidir layout.
 */
export function LaunchTable({ items, locale }: { items: LaunchListItem[]; locale: string }) {
  const t = useTranslations("launches.table");

  return (
    <>
      <div className="hidden overflow-x-auto md:block">
        <table className="w-full border-collapse text-sm">
          <thead>
            <tr className="border-b border-border text-left">
              <Th>{t("date")}</Th>
              <Th>{t("mission")}</Th>
              <Th>{t("rocket")}</Th>
              <Th>{t("site")}</Th>
              <Th>{t("orbit")}</Th>
              <Th>{t("status")}</Th>
            </tr>
          </thead>
          <tbody>
            {items.map((item) => (
              <LaunchRow item={item} key={item.slug} locale={locale} />
            ))}
          </tbody>
        </table>
      </div>

      <ul className="flex flex-col gap-3 md:hidden">
        {items.map((item) => (
          <LaunchCard item={item} key={item.slug} locale={locale} />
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

function LaunchRow({ item, locale }: { item: LaunchListItem; locale: string }) {
  const t = useTranslations("launches.table");

  return (
    <tr className="border-b border-border/50 hover:bg-foreground/[0.03]">
      <td className="py-2.5 pr-4 align-top">
        <Link className="hover:underline focus-visible:underline" href={`/launches/${item.slug}`}>
          <LaunchDate countdownMode={item.countdownMode} net={item.net} netPrecision={item.netPrecision} />
        </Link>
      </td>
      <td className="py-2.5 pr-4 align-top">
        <Link className="hover:underline focus-visible:underline" href={`/launches/${item.slug}`}>
          <p className="font-medium">{item.name}</p>
        </Link>
        {item.provider ? <p className="text-xs text-muted-foreground">{item.provider.name}</p> : null}
      </td>
      <td className="py-2.5 pr-4 align-top text-muted-foreground">{item.rocket?.name ?? null}</td>
      <td className="py-2.5 pr-4 align-top text-muted-foreground">
        {item.pad
          ? [item.pad.name, item.pad.location?.countryCode ? formatCountry(item.pad.location.countryCode, locale) : null]
              .filter(Boolean)
              .join(", ")
          : null}
      </td>
      <td className="py-2.5 pr-4 align-top text-muted-foreground">
        {item.orbit?.name ?? t("unknownOrbit")}
      </td>
      <td className="py-2.5 align-top">
        <StatusPip status={item.status} />
      </td>
    </tr>
  );
}

function LaunchCard({ item, locale }: { item: LaunchListItem; locale: string }) {
  const t = useTranslations("launches.table");

  return (
    <li>
      <Link
        className="flex flex-col gap-2 rounded-md border border-border p-3 transition-colors hover:border-border-strong focus-visible:border-border-strong"
        href={`/launches/${item.slug}`}
      >
        <div className="flex flex-wrap items-center justify-between gap-2">
          <LaunchDate
            className="text-xs text-muted-foreground"
            countdownMode={item.countdownMode}
            net={item.net}
            netPrecision={item.netPrecision}
          />
          <StatusPip status={item.status} />
        </div>
        <p className="font-medium">{item.name}</p>
        <p className="text-xs text-muted-foreground">
          {[
            item.provider?.name,
            item.rocket?.name,
            item.pad
              ? [item.pad.name, item.pad.location?.countryCode ? formatCountry(item.pad.location.countryCode, locale) : null]
                  .filter(Boolean)
                  .join(", ")
              : null,
            item.orbit?.name ?? t("unknownOrbit"),
          ]
            .filter(Boolean)
            .join(" · ")}
        </p>
      </Link>
    </li>
  );
}
