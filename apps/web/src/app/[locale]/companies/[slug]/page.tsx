import type { ReactNode } from "react";
import { notFound } from "next/navigation";
import { useTranslations } from "next-intl";
import { getTranslations, setRequestLocale } from "next-intl/server";
import { SourceNotice } from "@/components/data-health/SourceNotice";
import { CadenceStat } from "@/components/companies/CadenceStat";
import { MomentumIndicator } from "@/components/companies/MomentumIndicator";
import { ReliabilityAudit } from "@/components/companies/ReliabilityAudit";
import { ReliabilityStat } from "@/components/companies/ReliabilityStat";
import { CategoryBreakdown } from "@/components/charts/CategoryBreakdown";
import { StackedYearBars } from "@/components/charts/StackedYearBars";
import { LaunchTable } from "@/components/launches/LaunchTable";
import { Reveal } from "@/components/motion/Reveal";
import { formatCountry } from "@/lib/format/country";
import { ApiError, api } from "@/lib/api/client";
import type { ProviderOrbitUsage, ProviderRocketUsage } from "@/lib/api/types";

/**
 * Ficha do operador (Fase 7) — tudo do ranking, mais o bloco `audit`
 * ("a aritmética à vista", BR-03), foguetes/órbitas usados, lançamentos
 * recentes/próximos. `historical` nunca mostra reliability (BR-06).
 */
export default async function ProviderDetailPage({
  params,
}: {
  params: Promise<{ locale: string; slug: string }>;
}) {
  const { locale, slug } = await params;
  setRequestLocale(locale);

  let detail;
  try {
    detail = await api.providerBySlug(slug);
  } catch (error) {
    if (error instanceof ApiError && error.status === 404) notFound();
    throw error;
  }

  const [t, tCharts] = await Promise.all([getTranslations("companies"), getTranslations("charts")]);
  const { provider, stats, audit, rockets, orbits, launchesPerYear, recentLaunches, upcomingLaunches } = detail;

  const country = provider.countryCodes.map((code) => formatCountry(code, locale)).join(", ");
  const rocketTotal = rockets.reduce((acc, r) => acc + r.launchCount, 0);
  const orbitTotal = orbits.reduce((acc, o) => acc + o.launchCount, 0);

  return (
    <div className="flex flex-col gap-8">
      <SourceNotice meta={detail.meta} />

      <header className="intro-shell flex flex-col gap-3">
        <div className="flex flex-col items-start gap-3 sm:flex-row sm:items-center">
          <div className="min-w-0">
            <h1 className="display-gradient break-words font-display text-3xl font-semibold tracking-tight sm:text-4xl">
              {provider.name}
            </h1>
            <p className="text-sm text-muted-foreground">
              {[country, provider.type].filter(Boolean).join(" · ")}
            </p>
          </div>
        </div>

        {provider.description ? (
          <p className="max-w-prose text-sm text-muted-foreground">{provider.description}</p>
        ) : null}

        {provider.wikiUrl ? (
          <a
            className="w-fit text-sm underline underline-offset-4 hover:text-foreground"
            href={provider.wikiUrl}
            rel="noreferrer"
            target="_blank"
          >
            {t("detail.wiki")}
          </a>
        ) : null}
      </header>

      <section className="spacek-panel flex flex-wrap items-center gap-6 p-4">
        <span className="text-sm text-muted-foreground">
          {t("activity.flown", { count: stats.decidedTotal })}
          {stats.pendingCount > 0 ? <> · {t("activity.planned", { count: stats.pendingCount })}</> : null}
        </span>
        <ReliabilityStat
          decidedTotal={stats.decidedTotal}
          reliability={stats.reliability}
          size="lg"
          successCount={stats.successCount}
        />
        <MomentumIndicator momentum={stats.momentum} />
        <CadenceStat stats={stats} />
        {stats.llConsecutiveSuccesses !== null ? (
          <ConsecutiveSuccesses count={stats.llConsecutiveSuccesses} />
        ) : null}
      </section>

      {stats.reliability !== null ? (
        <Reveal>
          <SectionBlock title={t("detail.audit.title")}>
            <ReliabilityAudit audit={audit} stats={stats} />
          </SectionBlock>
        </Reveal>
      ) : stats.activityState === "historical" ? (
        <p className="text-sm italic text-muted-foreground">{t("detail.noReliabilityHistorical")}</p>
      ) : null}

      {launchesPerYear.length > 0 ? (
        <Reveal>
          <SectionBlock title={t("detail.launchesPerYear")}>
            <StackedYearBars
              legend={{
                success: tCharts("yearsLegend.success"),
                partial: tCharts("yearsLegend.partial"),
                failure: tCharts("yearsLegend.failure"),
                pending: tCharts("yearsLegend.pending"),
              }}
              partialLabel={tCharts("partialYear")}
              years={launchesPerYear}
            />
          </SectionBlock>
        </Reveal>
      ) : null}

      <div className="grid gap-6 md:grid-cols-2">
        {rockets.length > 0 ? (
          <Reveal>
            <SectionBlock title={t("detail.rockets")}>
              <CategoryBreakdown
                items={rockets.map((r: ProviderRocketUsage) => ({
                  label: r.name,
                  count: r.launchCount,
                  sharePct: rocketTotal > 0 ? (r.launchCount / rocketTotal) * 100 : 0,
                }))}
                otherLabel={(count, typesCount) => t("detail.otherRockets", { count, typesCount })}
              />
            </SectionBlock>
          </Reveal>
        ) : null}

        {orbits.length > 0 ? (
          <Reveal>
            <SectionBlock title={t("detail.orbits")}>
              <CategoryBreakdown
                items={orbits.map((o: ProviderOrbitUsage) => ({
                  label: o.name,
                  count: o.launchCount,
                  sharePct: orbitTotal > 0 ? (o.launchCount / orbitTotal) * 100 : 0,
                }))}
                otherLabel={(count, typesCount) => t("detail.otherOrbits", { count, typesCount })}
              />
            </SectionBlock>
          </Reveal>
        ) : null}
      </div>

      {upcomingLaunches.length > 0 ? (
        <Reveal>
          <SectionBlock title={t("detail.upcomingLaunches")}>
            <LaunchTable items={upcomingLaunches} locale={locale} />
          </SectionBlock>
        </Reveal>
      ) : null}

      {recentLaunches.length > 0 ? (
        <Reveal>
          <SectionBlock title={t("detail.recentLaunches")}>
            <LaunchTable items={recentLaunches} locale={locale} />
          </SectionBlock>
        </Reveal>
      ) : null}
    </div>
  );
}

function SectionBlock({ title, children }: { title: string; children: ReactNode }) {
  return (
    <section className="rounded-lg border border-border p-4 sm:p-6">
      <h2 className="mb-4 text-xs font-semibold uppercase tracking-wider text-muted-foreground">{title}</h2>
      {children}
    </section>
  );
}

function ConsecutiveSuccesses({ count }: { count: number }) {
  const t = useTranslations("companies.detail");
  return <span className="tabular text-sm text-muted-foreground">{t("consecutiveSuccesses", { count })}</span>;
}
