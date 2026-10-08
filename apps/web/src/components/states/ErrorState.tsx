import { CircleAlert } from "lucide-react";
import { useTranslations } from "next-intl";
import { Button } from "@/components/ui/button";
import { Link } from "@/i18n/navigation";

/**
 * Erro visível ao usuário SEMPRE passa por i18n — nunca a mensagem crua da
 * API (docs/09-convencoes.md). O `code` da RFC 7807 fica para o log, não para
 * a tela.
 */
export function ErrorState({ onRetry, clearHref }: { onRetry?: () => void; clearHref?: string }) {
  const t = useTranslations("state.error");

  return (
    <div
      className="flex flex-col items-center gap-3 rounded-lg border border-dashed px-6 py-12 text-center"
      role="alert"
    >
      <CircleAlert aria-hidden className="size-6 text-muted-foreground" />
      <p className="font-medium">{t("title")}</p>
      <p className="max-w-prose text-sm text-muted-foreground">{t("body")}</p>
      <div className="flex flex-wrap justify-center gap-3">
      {onRetry ? (
        <Button onClick={onRetry} size="sm" variant="outline">
          {t("retry")}
        </Button>
      ) : null}
      {clearHref ? <Button asChild size="sm" variant="outline"><Link href={clearHref}>{t("clear")}</Link></Button> : null}
      <Button asChild size="sm" variant="outline"><Link href="/">{t("backHome")}</Link></Button>
      </div>
    </div>
  );
}
