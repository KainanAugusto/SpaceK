"use client";

import { useEffect, useState } from "react";
import { useFormatter, useTranslations } from "next-intl";
import {
  formatExact,
  formatHour,
  formatWindowText,
  isTickingMode,
  LAUNCH_WINDOW_SPREAD_MIN,
  remainingParts,
} from "./countdown-format";
import type { CountdownMode, NetPrecision } from "@/lib/api/types";

/**
 * `components/countdown/` — a assinatura do produto (docs/06-frontend.md, "O
 * contador"). O servidor manda `countdownMode` (BR-08); este componente
 * NUNCA deriva o modo a partir de `netPrecision` — só escolhe o texto dentro
 * do modo que já chegou pronto.
 */
export function Countdown({
  net,
  countdownMode,
  netPrecision,
  windowStart,
  windowEnd,
  isAwaitingResult,
  llLastUpdated,
  className,
}: {
  net: string;
  countdownMode: CountdownMode;
  netPrecision: NetPrecision;
  windowStart: string | null;
  windowEnd: string | null;
  isAwaitingResult: boolean;
  llLastUpdated: string;
  className?: string;
}) {
  const t = useTranslations("countdown");
  const format = useFormatter();

  const [nowMs, setNowMs] = useState(() => Date.now());
  const [reducedMotion, setReducedMotion] = useState(false);

  useEffect(() => {
    const media = window.matchMedia("(prefers-reduced-motion: reduce)");
    setReducedMotion(media.matches);
    const onChange = (event: MediaQueryListEvent) => setReducedMotion(event.matches);
    media.addEventListener("change", onChange);
    return () => media.removeEventListener("change", onChange);
  }, []);

  // `prefers-reduced-motion` desliga o tick de segundos e cai na resolução de
  // minuto — mesmo tratamento visual do modo `hour` (docs/06-frontend.md).
  const effectiveMode = reducedMotion && countdownMode === "exact" ? "hour" : countdownMode;
  const ticking = isTickingMode(effectiveMode) && !isAwaitingResult;

  useEffect(() => {
    if (!ticking) return;
    const intervalMs = effectiveMode === "exact" ? 1_000 : 30_000;
    const id = setInterval(() => setNowMs(Date.now()), intervalMs);
    return () => clearInterval(id);
  }, [ticking, effectiveMode]);

  const sourceUpdatedAt = format.dateTime(new Date(llLastUpdated), { dateStyle: "medium", timeStyle: "short", timeZone: "UTC" });

  let valueNode: React.ReactNode;
  let windowNode: React.ReactNode = null;

  if (isAwaitingResult) {
    valueNode = t("awaitingResult");
  } else if (effectiveMode === "exact" || effectiveMode === "hour") {
    const parts = remainingParts(net, nowMs);
    if (!parts) {
      valueNode = t("windowOpen");
    } else {
      valueNode = `T− ${effectiveMode === "exact" ? formatExact(parts) : formatHour(parts)}`;

      const spreadMin =
        windowStart && windowEnd
          ? (new Date(windowEnd).getTime() - new Date(windowStart).getTime()) / 60_000
          : 0;
      if (windowStart && windowEnd && spreadMin > LAUNCH_WINDOW_SPREAD_MIN) {
        windowNode = t("windowRange", {
          start: format.dateTime(new Date(windowStart), "timeOnly"),
          end: format.dateTime(new Date(windowEnd), "timeOnly"),
        });
      }
    }
  } else if (effectiveMode === "day") {
    valueNode = t("dayLabel", {
      relative: format.relativeTime(new Date(net), new Date(nowMs)),
      date: format.dateTime(new Date(net), "dayMonthYear"),
    });
  } else {
    valueNode = formatWindowText(t, format.dateTime, netPrecision, net);
  }

  return (
    <div className={className}>
      {/* `valueNode` depends on the clock — server render and hydration may
          instante de hidratação no cliente nunca batem no segundo. Isto é
          exatamente o caso que o React documenta para `suppressHydrationWarning`
          (relógio/data): a divergência é esperada, não um bug de renderização. */}
      <p
        className="tabular break-words text-[clamp(1.5rem,5vw,3.75rem)] font-semibold leading-tight tracking-tight"
        suppressHydrationWarning
      >
        {valueNode}
      </p>
      {windowNode ? (
        <p className="tabular mt-1 text-sm text-muted-foreground">{windowNode}</p>
      ) : null}
      <p className="mt-2 text-xs text-muted-foreground" suppressHydrationWarning>
        {t("updated", { date: sourceUpdatedAt })}
      </p>
    </div>
  );
}
