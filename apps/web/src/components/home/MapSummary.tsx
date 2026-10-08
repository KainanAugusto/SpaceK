import { Globe2 } from "lucide-react";
import { useTranslations } from "next-intl";
import { Link } from "@/i18n/navigation";
import type { Overview } from "@/lib/api/types";

export function MapSummary({ summary }: { summary: Overview["mapSummary"] }) {
  const t = useTranslations("home.mapSummary");

  return (
    <section className="flex flex-wrap items-center justify-between gap-4 rounded-lg border border-border p-4 sm:p-6">
      <div className="flex items-center gap-3 text-sm text-muted-foreground">
        <Globe2 aria-hidden className="size-5 shrink-0 text-muted-foreground" />
        <p>
          {t("summary", {
            pads: summary.padCount,
            countries: summary.countryCount,
          })}
        </p>
      </div>
      <Link
        className="shrink-0 text-sm underline underline-offset-4 hover:text-foreground focus-visible:text-foreground"
        href="/map"
      >
        {t("viewMap")}
      </Link>
    </section>
  );
}
