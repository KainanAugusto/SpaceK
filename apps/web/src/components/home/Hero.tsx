import Image from "next/image";
import { useFormatter, useTranslations } from "next-intl";
import { Countdown } from "@/components/countdown/Countdown";
import { ImageCredit } from "@/components/data-health/Attribution";
import { StatusPip } from "@/components/launch/StatusPip";
import { Parallax } from "@/components/motion/Parallax";
import { formatCountry } from "@/lib/format/country";
import { cn } from "@/lib/utils";
import { Link } from "@/i18n/navigation";
import type { HeroLaunch, HeroStep } from "@/lib/api/types";

/**
 * O herói — BR-09. `heroStep` decide o tratamento; o componente nunca
 * recalcula a cadeia de fallback, só exibe o degrau que o servidor escolheu.
 */
export function Hero({
  launch,
  heroStep,
  isFallbackToPast,
  locale,
}: {
  launch: HeroLaunch | null;
  heroStep: HeroStep;
  isFallbackToPast: boolean;
  locale: string;
}) {
  const t = useTranslations("home.hero");
  const format = useFormatter();

  if (!launch || heroStep === null) {
    return (
      <section id="upcoming" className="rounded-lg border border-dashed border-border p-10 text-center text-muted-foreground">
        {t("noData")}
      </section>
    );
  }

  const eyebrow =
    heroStep === 0 ? t("liveNow") : isFallbackToPast ? t("lastLaunch") : t("eyebrow");

  const chips = [
    launch.rocket?.name ?? null,
    launch.provider?.name ?? null,
    launch.pad
      ? [launch.pad.name, launch.pad.location?.countryCode ? formatCountry(launch.pad.location.countryCode, locale) : null]
          .filter(Boolean)
          .join(", ")
      : null,
    launch.orbit?.name ?? null,
  ].filter((chip): chip is string => Boolean(chip));

  return (
    <section id="upcoming" className="mission-panel relative isolate overflow-hidden">
      {launch.image ? (
        <Parallax className="absolute inset-0 -z-10">
          <Image
            alt=""
            className="object-cover"
            fill
            priority
            sizes="100vw"
            src={launch.image.url}
            unoptimized
          />
          <div className="absolute inset-0 bg-gradient-to-t from-background via-background/70 to-background/20" />
        </Parallax>
      ) : null}

      <div className="flex flex-col gap-6 p-6 sm:p-10">
        <div className="flex items-center gap-2">
          {heroStep === 0 ? (
            <StatusPip status="in_flight" />
          ) : (
            <p className="rounded-full border border-primary/30 bg-background/80 px-3 py-1.5 text-xs font-semibold uppercase tracking-wider text-primary">
              {eyebrow}
            </p>
          )}
        </div>

        {heroStep === 0 ? null : isFallbackToPast ? (
          <div>
            <p className="tabular text-3xl font-semibold tracking-tight sm:text-4xl">
              {format.dateTime(new Date(launch.net), "dayMonthYear")}
            </p>
            <div className="mt-2">
              <StatusPip status={launch.status} />
            </div>
          </div>
        ) : (
          <div>
            <Countdown
              countdownMode={launch.countdownMode}
              isAwaitingResult={launch.isAwaitingResult}
              llLastUpdated={launch.llLastUpdated}
              net={launch.net}
              netPrecision={launch.netPrecision}
              windowEnd={launch.windowEnd}
              windowStart={launch.windowStart}
            />
            {heroStep === 3 ? (
              <p className="mt-1 text-sm text-muted-foreground">{t("notConfirmed")}</p>
            ) : null}
          </div>
        )}

        <div>
          <h2 className="max-w-3xl font-display text-3xl font-semibold leading-tight tracking-tight sm:text-4xl">
            <Link className="hover:underline focus-visible:underline" href={`/launches/${launch.slug}`}>{launch.name}</Link>
          </h2>
          {launch.missionName && launch.missionName !== launch.name ? (
            <p className="mt-1 text-muted-foreground">{launch.missionName}</p>
          ) : null}
        </div>

        {chips.length > 0 ? (
          <ul className="flex flex-wrap gap-x-4 gap-y-2 text-sm text-muted-foreground">
            {chips.map((chip) => (
              <li className={cn("border-l border-border pl-4 first:border-l-0 first:pl-0")} key={chip}>
                {chip}
              </li>
            ))}
          </ul>
        ) : null}

        {launch.image ? (
          <ImageCredit
            className="mt-2"
            credit={launch.image.credit}
            licenseName={launch.image.licenseName}
            licenseUrl={launch.image.licenseUrl}
          />
        ) : null}
      </div>
    </section>
  );
}
