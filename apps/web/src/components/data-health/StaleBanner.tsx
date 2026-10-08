import { AlertTriangle, FlaskConical, ShieldAlert } from "lucide-react";
import { useFormatter, useTranslations } from "next-intl";
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import type { ResponseMeta } from "@/lib/api/types";

/**
 * BR-13 — a maquinaria de honestidade. Aparece quando o dado está atrasado, e
 * também quando a origem NÃO é `live`: dado de mirror ou de fixture nunca pode
 * ser exibido como se fosse de produção (docs/06-frontend.md).
 *
 * `fresh` + `live` não renderiza nada — banner permanente vira ruído e o
 * usuário para de ler.
 */
export function StaleBanner({ meta }: { meta: ResponseMeta }) {
  const t = useTranslations("dataHealth");
  const format = useFormatter();

  const isStale = meta.staleness !== "fresh";
  const isOffSource = meta.dataSource !== "live";
  const isDegraded = meta.contractHealth === "degraded";
  if (!isStale && !isOffSource && !isDegraded) return null;

  const age = meta.lastSyncedAt
    ? format.relativeTime(new Date(meta.lastSyncedAt))
    : t("sample.incomplete");

  return (
    <div className="flex flex-col gap-2">
      {isDegraded ? <Alert><ShieldAlert aria-hidden /><AlertTitle>{t("contract.title")}</AlertTitle><AlertDescription>{t("contract.body")}</AlertDescription></Alert> : null}
      {isOffSource ? (
        <Alert>
          <FlaskConical aria-hidden />
          <AlertTitle>
            {meta.dataSource === "dev_mirror" ? t("source.devMirror") : t("source.fixtures")}
          </AlertTitle>
        </Alert>
      ) : null}

      {isStale ? (
        <Alert variant={meta.staleness === "critical" ? "destructive" : "default"}>
          <AlertTriangle aria-hidden />
          <AlertTitle>
            {meta.staleness === "critical" ? t("critical.title") : t("stale.title")}
          </AlertTitle>
          <AlertDescription>
            {meta.staleness === "critical"
              ? t("critical.body", { age })
              : t("stale.body", { age })}
          </AlertDescription>
        </Alert>
      ) : null}
    </div>
  );
}
