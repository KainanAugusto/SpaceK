import { useTranslations } from "next-intl";
import { cn } from "@/lib/utils";

const LL2_URL = "https://thespacedevs.com/llapi";

/**
 * BR-14 — obrigação de licença, não enfeite. Link REAL e navegável: nunca
 * `<span>`, nunca `pointer-events: none`. Aparece em toda página que exibe
 * dado da LL2.
 */
export function Attribution({ className }: { className?: string }) {
  const t = useTranslations("attribution");

  return (
    <p className={cn("text-sm text-muted-foreground", className)}>
      <a
        className="underline underline-offset-4 hover:text-foreground focus-visible:text-foreground"
        href={LL2_URL}
        rel="noreferrer"
        target="_blank"
      >
        {t("data")}
      </a>
    </p>
  );
}

/**
 * Crédito e licença da imagem — obrigação separada da atribuição da API.
 * `credit` nulo omite a linha; nunca renderiza "by null" (BR-11).
 */
export function ImageCredit({
  credit,
  licenseName,
  licenseUrl,
  className,
}: {
  credit: string | null;
  licenseName: string | null;
  licenseUrl: string | null;
  className?: string;
}) {
  const t = useTranslations("attribution");

  if (!credit && !licenseName) return null;

  return (
    <p className={cn("text-xs text-muted-foreground", className)}>
      {credit ? t("imageCredit", { credit }) : null}
      {credit && licenseName ? " · " : null}
      {licenseName ? (
        licenseUrl ? (
          <a
            className="underline underline-offset-2 hover:text-foreground"
            href={licenseUrl}
            rel="noreferrer"
            target="_blank"
          >
            {t("license", { name: licenseName })}
          </a>
        ) : (
          t("license", { name: licenseName })
        )
      ) : null}
    </p>
  );
}
