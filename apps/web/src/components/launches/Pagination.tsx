import { useTranslations } from "next-intl";
import { Link } from "@/i18n/navigation";
import { cn } from "@/lib/utils";

/**
 * Genérico — reusado por Launches, Companies (e o que vier depois). O texto
 * do total (`"{count} lançamentos"` vs. `"{count} operadores"`) muda por
 * página, então entra pronto via `totalLabel`, nunca fixo aqui dentro
 * (mesmo erro que já aconteceu uma vez: este componente vinha com
 * `launches.pagination.totalResults` embutido e a Companies herdava
 * "56 launches" por engano).
 */
export function Pagination({
  page,
  totalPages,
  total,
  totalLabel,
  prevHref,
  nextHref,
}: {
  page: number;
  totalPages: number;
  total: number;
  totalLabel: string;
  prevHref: string | null;
  nextHref: string | null;
}) {
  const t = useTranslations("pagination");

  if (total === 0) return null;

  return (
    <nav aria-label={t("label")} className="flex flex-wrap items-center justify-between gap-3 border-t border-border pt-4 sm:flex-nowrap">
      <PagerLink href={prevHref}>{t("prev")}</PagerLink>
      <p className="tabular order-last w-full text-center text-xs text-muted-foreground sm:order-none sm:w-auto sm:text-sm">
        {t("pageOf", { page, totalPages })} · {totalLabel}
      </p>
      <PagerLink href={nextHref}>{t("next")}</PagerLink>
    </nav>
  );
}

function PagerLink({ href, children }: { href: string | null; children: string }) {
  const disabledClass = "text-muted-foreground/40";
  const activeClass = "text-foreground hover:underline focus-visible:underline";

  if (!href) {
    return (
      <span aria-disabled className={cn("inline-flex min-h-11 items-center text-sm", disabledClass)}>
        {children}
      </span>
    );
  }

  return (
    <Link className={cn("inline-flex min-h-11 items-center text-sm", activeClass)} href={href} scroll={false}>
      {children}
    </Link>
  );
}
