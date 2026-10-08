import { useFormatter, useTranslations } from "next-intl";
import { Link } from "@/i18n/navigation";
import { SectionCard } from "./SectionCard";
import { STATUS_COLOR_KIND, STATUS_DOT_CLASS } from "@/lib/launch-status";
import { cn } from "@/lib/utils";
import type { ThisWeekLaunch } from "@/lib/api/types";

/**
 * "This Week in Space" — janela rolante `−3d`/`+7d` (BR-08). Lado futuro só
 * tem tier ≤ `day`: nenhuma data solta de precisão anual aqui.
 */
export function ThisWeek({ items }: { items: ThisWeekLaunch[] }) {
  const t = useTranslations("home.thisWeek");
  const format = useFormatter();

  return (
    <SectionCard title={t("title")}>
      {items.length === 0 ? (
        <p className="text-sm text-muted-foreground">{t("empty")}</p>
      ) : (
        <ul className="flex snap-x gap-3 overflow-x-auto pb-1">
          {items.map((item) => {
            const kind = STATUS_COLOR_KIND[item.status];
            return (
              <li className="snap-start" key={item.slug}>
                <Link
                  className="flex h-full w-44 shrink-0 flex-col gap-2 rounded-md border border-border p-3 transition-colors hover:border-border-strong focus-visible:border-border-strong"
                  href={`/launches/${item.slug}`}
                >
                  <span
                    aria-hidden
                    className={cn(
                      "block h-0.5 w-8 rounded-full",
                      kind === "none" ? "bg-foreground animate-pulse" : STATUS_DOT_CLASS[kind],
                    )}
                  />
                  {item.status === "in_flight" ? (
                    <p className="text-xs font-semibold uppercase tracking-wider">
                      {t("liveNow")}
                    </p>
                  ) : (
                    <p className="tabular text-xs text-muted-foreground">
                      {format.dateTime(new Date(item.net), "dayMonth")}
                    </p>
                  )}
                  <p className="line-clamp-2 flex-1 text-sm font-medium">{item.name}</p>
                  {item.provider ? (
                    <p className="truncate text-xs text-muted-foreground">{item.provider.name}</p>
                  ) : null}
                </Link>
              </li>
            );
          })}
        </ul>
      )}
    </SectionCard>
  );
}
