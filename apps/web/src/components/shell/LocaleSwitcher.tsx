"use client";

import { useLocale, useTranslations } from "next-intl";
import { useTransition } from "react";
import { useSearchParams } from "next/navigation";
import { usePathname, useRouter } from "@/i18n/navigation";
import { routing } from "@/i18n/routing";
import { cn } from "@/lib/utils";

/**
 * Troca de locale preservando a rota atual. `useTransition` porque a troca é
 * uma navegação de servidor — sem ele o clique parece travado enquanto o RSC
 * volta.
 */
export function LocaleSwitcher() {
  const t = useTranslations("locale");
  const active = useLocale();
  const router = useRouter();
  const pathname = usePathname();
  const searchParams = useSearchParams();
  const [isPending, startTransition] = useTransition();

  return (
    <div aria-label={t("label")} className="flex items-center gap-1" role="group">
      {routing.locales.map((locale) => {
        const isActive = locale === active;
        return (
          <button
            aria-current={isActive ? "true" : undefined}
            className={cn(
              "rounded px-2 py-1 text-xs font-medium transition-colors",
              "focus-visible:ring-ring/50 focus-visible:outline-none focus-visible:ring-[3px]",
              isActive
                ? "bg-secondary text-secondary-foreground"
                : "text-muted-foreground hover:text-foreground",
            )}
            disabled={isPending || isActive}
            key={locale}
            onClick={() => {
              startTransition(() => {
                // `usePathname` do next-intl já devolve o caminho SEM o
                // prefixo de locale, então trocar o idioma preserva a rota
                // atual — inclusive páginas de detalhe com slug.
                const query = searchParams.toString();
                router.replace(query ? `${pathname}?${query}` : pathname, { locale });
              });
            }}
            type="button"
          >
            {locale === "en" ? "EN" : "PT"}
            <span className="sr-only"> — {t(locale)}</span>
          </button>
        );
      })}
    </div>
  );
}
