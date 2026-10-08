"use client";

import { useId, useMemo, useState } from "react";
import { geoNaturalEarth1, geoPath } from "d3-geo";
import type { GeoProjection } from "d3-geo";
import { feature } from "topojson-client";
import type { GeometryCollection, Topology } from "topojson-specification";
import { useFormatter, useTranslations } from "next-intl";
import { formatCountry } from "@/lib/format/country";
import { cn } from "@/lib/utils";
import type { PadSummary } from "@/lib/api/types";
import landTopologyJson from "world-atlas/land-110m.json";

const WIDTH = 960;
const HEIGHT = 500;
const MARKER_RADIUS = 3.5;
const MARKER_RADIUS_SELECTED = 5.5;

/**
 * ADR 0004 — TopoJSON do `world-atlas` embutido no bundle, projetado com
 * `d3-geo`. Zero request externo, zero tile provider.
 *
 * `world-atlas` não publica tipos; o TS infere a forma do JSON literal, que
 * não bate estruturalmente com os tipos recursivos de `topojson-specification`
 * (mesmo dado, duas descrições de tipo diferentes) — daí o cast via `unknown`.
 */
const landTopology = landTopologyJson as unknown as Topology;
const landFeature = feature(landTopology, landTopology.objects.land as GeometryCollection);

const projection: GeoProjection = geoNaturalEarth1().fitSize([WIDTH, HEIGHT], landFeature);
const LAND_PATH = geoPath(projection)(landFeature) ?? "";

interface Point {
  item: PadSummary;
  x: number;
  y: number;
}

/** 250 pads no máximo (ADR 0004) — sem clustering, cada um focável por teclado. */
export function LaunchMap({ pads, locale }: { pads: readonly PadSummary[]; locale: string }) {
  const t = useTranslations("map");
  const format = useFormatter();
  const [selectedId, setSelectedId] = useState<number | null>(null);
  const selectorId = useId();

  const points = useMemo<Point[]>(() => {
    const result: Point[] = [];
    for (const item of pads) {
      const { latitude, longitude } = item.pad;
      if (latitude === null || longitude === null) continue;
      const projected = projection([longitude, latitude]);
      if (projected) result.push({ item, x: projected[0], y: projected[1] });
    }
    return result;
  }, [pads]);

  const selected = points.find((point) => point.item.pad.id === selectedId)?.item ?? null;

  function select(id: number) {
    setSelectedId(id);
  }

  return (
    <div className="grid gap-4 lg:grid-cols-[minmax(0,2fr)_minmax(240px,1fr)]">
      <div className="min-w-0 space-y-4">
        <svg
        aria-label={t("svgTitle")}
        className="w-full rounded-lg border border-border bg-muted/30"
        viewBox={`0 0 ${WIDTH} ${HEIGHT}`}
      >
        <path aria-hidden className="fill-muted stroke-border" d={LAND_PATH} strokeWidth={0.5} />
        {points.map(({ item, x, y }) => {
          const isSelected = item.pad.id === selectedId;
          return (
            <circle
              aria-label={t("markerLabel", { name: item.pad.name, count: item.launchCount })}
              aria-pressed={isSelected}
              className={cn(
                "cursor-pointer stroke-background transition-[fill] focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-foreground",
                isSelected ? "fill-foreground" : "fill-muted-foreground hover:fill-foreground",
              )}
              cx={x}
              cy={y}
              key={item.pad.id}
              onClick={() => select(item.pad.id)}
              onFocus={() => select(item.pad.id)}
              onKeyDown={(event) => {
                if (event.key === "Enter" || event.key === " ") {
                  event.preventDefault();
                  select(item.pad.id);
                }
              }}
              r={isSelected ? MARKER_RADIUS_SELECTED : MARKER_RADIUS}
              role="button"
              strokeWidth={1}
              tabIndex={0}
            >
              <title>{item.pad.name}</title>
            </circle>
          );
        })}
        </svg>
        <div className="space-y-1.5">
          <label className="text-sm font-medium" htmlFor={selectorId}>{t("selectSite")}</label>
          <select
            className="min-h-11 w-full rounded-md border border-border bg-background px-3 text-sm"
            id={selectorId}
            onChange={(event) => setSelectedId(event.target.value ? Number(event.target.value) : null)}
            value={selected?.pad.id ?? ""}
          >
            <option value="">{t("selectPrompt")}</option>
            {points.map(({ item }) => <option key={item.pad.id} value={item.pad.id}>{item.pad.name}</option>)}
          </select>
          <p className="text-xs text-muted-foreground">{t("interactionHint")}</p>
        </div>
      </div>

      <div aria-live="polite" aria-atomic="true"><PadDetailPanel format={format} locale={locale} pad={selected} /></div>
    </div>
  );
}

function PadDetailPanel({
  pad,
  locale,
  format,
}: {
  pad: PadSummary | null;
  locale: string;
  format: ReturnType<typeof useFormatter>;
}) {
  const t = useTranslations("map.detail");

  if (!pad) {
    return (
      <div className="flex items-center rounded-lg border border-dashed border-border p-4 text-sm text-muted-foreground">
        {t("prompt")}
      </div>
    );
  }

  const countryCode = pad.pad.location?.countryCode ?? null;

  return (
    <div className="flex flex-col gap-3 rounded-lg border border-border p-4">
      <div>
        <p className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">
          {countryCode && countryCode !== "??" ? formatCountry(countryCode, locale) : t("noCountry")}
        </p>
        <h3 className="font-display text-lg font-semibold">{pad.pad.name}</h3>
      </div>

      <dl className="flex flex-col gap-2 text-sm">
        <Row label={t("launchCountLabel")} value={format.number(pad.launchCount, "integer")} />
        {pad.lastLaunch ? <Row
          label={t("lastLaunchLabel")}
          value={format.dateTime(new Date(pad.lastLaunch), "dayMonthYear")}
        /> : null}
        <Row
          label={t("nextLaunchLabel")}
          value={pad.nextLaunch ? format.dateTime(new Date(pad.nextLaunch), "dayMonthYear") : t("noNextLaunch")}
        />
        {pad.topProvider ? <Row label={t("topProviderLabel")} value={pad.topProvider.name} /> : null}
      </dl>
    </div>
  );
}

function Row({ label, value }: { label: string; value: string }) {
  return (
    <div className="flex justify-between gap-4">
      <dt className="text-muted-foreground">{label}</dt>
      <dd className="min-w-0 break-words text-right font-mono tabular-nums">{value}</dd>
    </div>
  );
}
