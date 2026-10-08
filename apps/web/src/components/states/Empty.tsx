import { SearchX } from "lucide-react";
import { useTranslations } from "next-intl";
import { Link } from "@/i18n/navigation";
import { Button } from "@/components/ui/button";

/**
 * Estado vazio obrigatório (docs/06-frontend.md): diz **por que** está vazio
 * — nomeando os filtros ativos — e oferece a saída. "Nenhum resultado" sozinho
 * deixa o usuário sem ação.
 */
export function Empty({
  activeFilters,
  clearHref,
}: {
  activeFilters: readonly string[];
  clearHref: string;
}) {
  const t = useTranslations("state.empty");

  return (
    <div className="flex flex-col items-center gap-3 rounded-lg border border-dashed px-6 py-12 text-center">
      <SearchX aria-hidden className="size-6 text-muted-foreground" />
      <p className="font-medium">{t("title")}</p>

      {activeFilters.length > 0 ? (
        <p className="max-w-prose text-sm text-muted-foreground">
          {t("withFilters", { filters: activeFilters.join(", ") })}
        </p>
      ) : null}

      <Button asChild size="sm" variant="outline">
        <Link href={clearHref}>{t("clear")}</Link>
      </Button>
    </div>
  );
}
