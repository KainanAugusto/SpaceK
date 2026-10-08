import { getTranslations, setRequestLocale } from "next-intl/server";
import { Globe2 } from "lucide-react";
import { PageIntro } from "@/components/shell/PageIntro";
import { Empty } from "@/components/states/Empty";
import { SourceNotice } from "@/components/data-health/SourceNotice";
import { SampleDeclaration } from "@/components/data-health/SampleDeclaration";
import { MapFilters } from "@/components/map/MapFilters";
import { LaunchMap } from "@/components/map/LaunchMap";
import { api } from "@/lib/api/client";
import { describeActiveFilters, parseMapFilters, toApiParams } from "./filters";

/**
 * Fase 8 — Launch Map: SVG projetado no app (ADR 0004), sem tiles externos.
 * `omittedWithoutCoordinates` é exibido, nunca escondido (`BR-11`) — mapa
 * que descarta ponto em silêncio mente sobre volume.
 */
export default async function MapPage({
  params,
  searchParams,
}: {
  params: Promise<{ locale: string }>;
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  const { locale } = await params;
  setRequestLocale(locale);

  const rawSearchParams = await searchParams;
  const filters = parseMapFilters(rawSearchParams);

  const [facets, pads, t, tStatus] = await Promise.all([
    api.facets(),
    api.pads(toApiParams(filters)),
    getTranslations("map"),
    getTranslations("launchStatus"),
  ]);

  const activeFilterLabels = describeActiveFilters(filters, facets, locale, t, tStatus);

  return (
    <div className="flex flex-col gap-6">
      <SourceNotice meta={pads.meta} />

      <PageIntro description={t("description")} icon={<Globe2 className="size-6" />} title={t("title")} />
      <SampleDeclaration meta={pads.meta} />

      <MapFilters facets={facets} filters={filters} locale={locale} />

      {pads.items.length === 0 ? (
        <Empty activeFilters={activeFilterLabels} clearHref="/map" />
      ) : (
        <LaunchMap locale={locale} pads={pads.items} />
      )}

      {/* BR-11 — visível independente do mapa ter pontos: um recorte pode
          bater só em sítios sem coordenada, e isso não pode desaparecer. */}
      {pads.omittedWithoutCoordinates > 0 ? (
        <p className="text-sm text-muted-foreground">{t("omitted", { count: pads.omittedWithoutCoordinates })}</p>
      ) : null}
    </div>
  );
}
