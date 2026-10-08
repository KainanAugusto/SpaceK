import type { ReactNode } from "react";
import { notFound } from "next/navigation";
import { useTranslations } from "next-intl";
import { getTranslations, setRequestLocale } from "next-intl/server";
import Image from "next/image";
import { Countdown } from "@/components/countdown/Countdown";
import { LaunchDate } from "@/components/launch/LaunchDate";
import { StatusPip } from "@/components/launch/StatusPip";
import { ImageCredit } from "@/components/data-health/Attribution";
import { SourceNotice } from "@/components/data-health/SourceNotice";
import { Reveal } from "@/components/motion/Reveal";
import { ScrollProgress } from "@/components/motion/ScrollProgress";
import { formatCountry } from "@/lib/format/country";
import { ApiError, api } from "@/lib/api/client";
import { Link } from "@/i18n/navigation";

const CONCLUDED_STATUSES = new Set(["success", "failure", "partial_failure"]);

/**
 * Mission Detail (Fase 7) — página de fatos, não hero cinematográfico
 * (docs/06 não pede um). Sem `Parallax` na imagem (regra dura da ADR 0013:
 * parallax só no hero da Home). Sem seção de webcast (`vid_urls` sempre
 * vazio) e sem seção PAYLOAD (BR-15) — confirmado, não construídas.
 */
export default async function MissionDetailPage({
  params,
}: {
  params: Promise<{ locale: string; slug: string }>;
}) {
  const { locale, slug } = await params;
  setRequestLocale(locale);

  let launch;
  try {
    launch = await api.launchBySlug(slug);
  } catch (error) {
    if (error instanceof ApiError && error.status === 404) notFound();
    throw error;
  }

  const t = await getTranslations("missionDetail");
  const isConcluded = CONCLUDED_STATUSES.has(launch.status);
  const site = launch.pad
    ? [launch.pad.name, launch.pad.location?.countryCode ? formatCountry(launch.pad.location.countryCode, locale) : null]
        .filter(Boolean)
        .join(", ")
    : null;

  return (
    <div className="flex flex-col gap-8">
      <ScrollProgress />
      <SourceNotice meta={launch.meta} />

      <header className="intro-shell flex flex-col gap-3">
        <StatusPip status={launch.status} />
        <h1 className="display-gradient font-display text-3xl font-semibold tracking-tight sm:text-4xl">{launch.name}</h1>
        {launch.missionName && launch.missionName !== launch.name ? (
          <p className="text-muted-foreground">{launch.missionName}</p>
        ) : null}

        {isConcluded ? (
          <LaunchDate
            className="text-2xl font-medium"
            countdownMode={launch.countdownMode}
            net={launch.net}
            netPrecision={launch.netPrecision}
          />
        ) : (
          <Countdown
            countdownMode={launch.countdownMode}
            isAwaitingResult={launch.isAwaitingResult}
            llLastUpdated={launch.llLastUpdated}
            net={launch.net}
            netPrecision={launch.netPrecision}
            windowEnd={launch.windowEnd}
            windowStart={launch.windowStart}
          />
        )}
      </header>

      {launch.image ? (
        <Reveal>
          <div className="flex flex-col gap-2">
            <div className="relative aspect-video overflow-hidden rounded-lg border border-border">
              <Image alt="" className="object-cover" fill sizes="800px" src={launch.image.url} unoptimized />
            </div>
            <ImageCredit
              credit={launch.image.credit}
              licenseName={launch.image.licenseName}
              licenseUrl={launch.image.licenseUrl}
            />
          </div>
        </Reveal>
      ) : null}

      <Reveal>
        <dl className="grid gap-6 sm:grid-cols-2">
          {launch.provider ? <Fact label={t("operator")}><Link className="underline underline-offset-4" href={`/companies/${launch.provider.slug}`}>{launch.provider.name}</Link></Fact> : null}

          {launch.rocket ? <Fact label={t("rocket")}>
            <div className="flex flex-col gap-1">
              <span>{launch.rocket.name}</span>
              {launch.rocket && launch.rocket.families.length > 0 ? (
                <span className="text-xs text-muted-foreground">{launch.rocket.families.join(", ")}</span>
              ) : null}
              <div className="flex flex-wrap gap-2 text-xs text-muted-foreground">
                {launch.rocket?.reusable ? (
                  <span className="rounded-full border border-border px-2 py-0.5">{t("reusable")}</span>
                ) : null}
                {launch.rocket?.maidenFlight ? (
                  <span>{t("inServiceSince", { year: new Date(launch.rocket.maidenFlight).getUTCFullYear() })}</span>
                ) : null}
              </div>
            </div>
          </Fact> : null}

          {site ? <Fact label={t("site")}>{site}</Fact> : null}
          <Fact label={t("orbit")}>{launch.orbit?.name ?? t("noOrbitData")}</Fact>

          {launch.missionType || launch.missionDescription ? (
            <Fact className="sm:col-span-2" label={t("mission")}>
              <div className="flex flex-col gap-1">
                {launch.missionType ? <span>{launch.missionType}</span> : null}
                {launch.missionDescription ? (
                  <span className="text-sm text-muted-foreground">{launch.missionDescription}</span>
                ) : null}
              </div>
            </Fact>
          ) : null}
        </dl>
      </Reveal>

      {launch.failReason ? (
        <Reveal>
          <section className="rounded-lg border border-border p-4">
            <h2 className="mb-2 text-xs font-semibold uppercase tracking-wider text-muted-foreground">
              {t("failReason")}
            </h2>
            <p className="text-sm">{launch.failReason}</p>
          </section>
        </Reveal>
      ) : null}

      {launch.agencyAttemptCount !== null && launch.provider ? (
        <AgencyAttempt count={launch.agencyAttemptCount} providerName={launch.provider.name} />
      ) : null}
    </div>
  );
}

function Fact({ label, children, className }: { label: string; children: ReactNode; className?: string }) {
  return (
    <div className={className}>
      <dt className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">{label}</dt>
      <dd className="mt-1 text-sm">{children}</dd>
    </div>
  );
}

function AgencyAttempt({ count, providerName }: { count: number; providerName: string }) {
  const t = useTranslations("missionDetail");
  return (
    <p className="tabular text-xs text-muted-foreground">
      {t("agencyAttempt", { count, name: providerName })}
    </p>
  );
}
