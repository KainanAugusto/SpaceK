import { FlaskConical } from "lucide-react";
import { useTranslations } from "next-intl";
import { Alert, AlertTitle } from "@/components/ui/alert";
import type { ResponseMeta } from "@/lib/api/types";

/** Production freshness is operational metadata; non-live sources remain explicit. BR-13. */
export function SourceNotice({ meta }: { meta: ResponseMeta }) {
  const t = useTranslations("dataHealth");
  if (meta.dataSource === "live") return null;

  return (
    <Alert>
      <FlaskConical aria-hidden />
      <AlertTitle>
        {meta.dataSource === "dev_mirror" ? t("source.devMirror") : t("source.fixtures")}
      </AlertTitle>
    </Alert>
  );
}
