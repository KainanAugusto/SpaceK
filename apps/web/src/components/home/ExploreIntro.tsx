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
    <section className="intro-shell flex flex-col gap-6">
      <div className="grid gap-5 md:grid-cols-[minmax(0,1fr)_minmax(0,1fr)] md:items-end">
        <div>
          <p className="mb-4 flex items-center gap-2 text-xs font-semibold uppercase tracking-[0.15em] text-primary"><Rocket aria-hidden className="size-4" />{t("eyebrow")}</p>
          <h1 className="display-gradient font-display text-4xl font-semibold leading-[1.08] tracking-tight sm:text-5xl lg:text-6xl">{t("title")}</h1>
        </div>
        <p className="max-w-xl text-sm leading-relaxed text-muted-foreground">{t("description")}</p>
      </div>
      <SampleDeclaration meta={meta} />
      <ul className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
        {AREAS.map(({ key, href, icon: Icon }) => (
          <li key={key}>
            <Link className="area-link group flex h-full flex-col gap-3 rounded-md p-4" href={href}>
              <div className="flex items-center justify-between text-primary"><Icon aria-hidden className="size-5" />{key === "upcoming" ? <ArrowDown aria-hidden className="size-4" /> : <ArrowUpRight aria-hidden className="size-4" />}</div>
              <span className="font-display text-base font-medium">{t(`${key}.question`)}</span>
              <span className="text-xs leading-relaxed text-muted-foreground">{t(`${key}.description`)}</span>
            </Link>
          </li>
        ))}
      </ul>
    </section>
  );
}
