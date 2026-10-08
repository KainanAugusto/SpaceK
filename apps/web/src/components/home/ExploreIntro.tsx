import { ArrowDown, ArrowUpRight, Building2, ChartNoAxesCombined, Globe2, Rocket } from "lucide-react";
import { useTranslations } from "next-intl";
import { Link } from "@/i18n/navigation";
import { SampleDeclaration } from "@/components/data-health/SampleDeclaration";
import type { ResponseMeta } from "@/lib/api/types";

const AREAS = [
  { key: "upcoming", href: "/#upcoming", icon: Rocket },
  { key: "archive", href: "/launches", icon: Globe2 },
  { key: "operators", href: "/companies", icon: Building2 },
  { key: "trends", href: "/analytics", icon: ChartNoAxesCombined },
] as const;

export function ExploreIntro({ meta }: { meta: ResponseMeta }) {
  const t = useTranslations("home.intro");
  return (
    <section className="flex flex-col gap-5">
      <div className="grid gap-5 md:grid-cols-[minmax(0,1fr)_minmax(0,1fr)] md:items-end">
        <div>
          <p className="mb-3 text-xs font-semibold uppercase tracking-[0.15em] text-muted-foreground">{t("eyebrow")}</p>
          <h1 className="font-display text-4xl font-semibold leading-tight tracking-tight sm:text-5xl">{t("title")}</h1>
        </div>
        <p className="max-w-xl text-sm leading-relaxed text-muted-foreground">{t("description")}</p>
      </div>
      <SampleDeclaration meta={meta} />
      <ul className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
        {AREAS.map(({ key, href, icon: Icon }) => (
          <li key={key}>
            <Link className="group flex h-full flex-col gap-3 rounded-md border border-border bg-card p-4 hover:border-border-strong" href={href}>
              <div className="flex items-center justify-between text-muted-foreground"><Icon aria-hidden className="size-4" />{key === "upcoming" ? <ArrowDown aria-hidden className="size-4" /> : <ArrowUpRight aria-hidden className="size-4" />}</div>
              <span className="font-display text-base font-medium">{t(`${key}.question`)}</span>
              <span className="text-xs leading-relaxed text-muted-foreground">{t(`${key}.description`)}</span>
            </Link>
          </li>
        ))}
      </ul>
    </section>
  );
}
