import { useTranslations } from "next-intl";
import { Attribution } from "@/components/data-health/Attribution";

/**
 * A atribuição da LL2 vive aqui porque BR-14 exige em TODA página que exibe
 * dado da fonte — pôr no footer do layout é o que garante isso por construção,
 * em vez de depender de cada página lembrar.
 */
export function SiteFooter() {
  const t = useTranslations("footer");

  return (
    <footer className="mt-16 border-t">
      <div className="mx-auto flex max-w-6xl flex-col gap-1 px-4 py-6">
        <Attribution />
        <p className="text-xs text-muted-foreground">{t("builtWith")}</p>
      </div>
    </footer>
  );
}
