import { setRequestLocale } from "next-intl/server";
import { Hero } from "@/components/home/Hero";
import { ExploreIntro } from "@/components/home/ExploreIntro";
import { MapSummary } from "@/components/home/MapSummary";
import { ThisWeek } from "@/components/home/ThisWeek";
import { TopProviders } from "@/components/home/TopProviders";
import { TrailingStats } from "@/components/home/TrailingStats";
import { YearsChart } from "@/components/home/YearsChart";
import { SourceNotice } from "@/components/data-health/SourceNotice";
import { Reveal } from "@/components/motion/Reveal";
import { api } from "@/lib/api/client";

/**
 * Fase 6.3 — a home de verdade: herói ciente de precisão (BR-08/BR-09),
 * This Week, últimos 12 meses, barras por ano (BR-12), top operadores
 * (BR-03/BR-04), resumo do mapa. Um request: `GET /overview`
 * (docs/04-api.md).
 */
export default async function HomePage({ params }: { params: Promise<{ locale: string }> }) {
  const { locale } = await params;
  setRequestLocale(locale);

  const overview = await api.overview();

  return (
    <div className="flex flex-col gap-8">
      <SourceNotice meta={overview.meta} />

      <ExploreIntro meta={overview.meta} />

      <Hero
        heroStep={overview.heroStep}
        isFallbackToPast={overview.isFallbackToPast}
        launch={overview.nextLaunch}
        locale={locale}
      />

      <Reveal>
        <ThisWeek items={overview.thisWeek} />
      </Reveal>

      <Reveal>
        <TrailingStats stats={overview.trailing12Months} />
      </Reveal>

      <Reveal>
        <YearsChart years={overview.years} />
      </Reveal>

      <Reveal>
        <TopProviders providers={overview.topProviders} />
      </Reveal>

      <Reveal>
        <MapSummary summary={overview.mapSummary} />
      </Reveal>
    </div>
  );
}
