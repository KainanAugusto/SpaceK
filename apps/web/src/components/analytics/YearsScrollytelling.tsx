"use client";

import { useTranslations } from "next-intl";
import { Pin } from "@/components/motion/Pin";
import { StackedYearBars } from "@/components/charts/StackedYearBars";
import { useActiveStep } from "@/lib/hooks/useActiveStep";
import { cn } from "@/lib/utils";
import type { YearBarDatum } from "@/components/charts/StackedYearBars";

/** Quatro eras historicamente reais do voo orbital — não um recorte de dado, é narrativa editorial sobre o mesmo gráfico. */
const ERAS = [
  { key: "spaceRace", from: 1957, to: 1969 },
  { key: "coldWarToPost", from: 1970, to: 2000 },
  { key: "commercialConsolidation", from: 2001, to: 2015 },
  { key: "reusableEra", from: 2016, to: 9999 },
] as const;

/**
 * O gráfico fixo, texto rolando ao lado (padrão Bloomberg/The Pudding) — a
 * primeira aplicação real de `Pin` + `useActiveStep` (construídos na 6.2,
 * reservados pra esta página desde a ADR 0013). Cada era esmaece os anos
 * fora do seu intervalo no MESMO gráfico — nunca troca de dado, só de foco.
 */
export function YearsScrollytelling({
  years,
  legend,
  partialLabel,
}: {
  years: YearBarDatum[];
  legend: { success: string; partial: string; failure: string; pending: string };
  partialLabel: string;
}) {
  const t = useTranslations("analytics.scrollytelling");
  const { activeStep, stepRefs } = useActiveStep(ERAS.length);
  // `activeStep` sempre indexa um item válido (useActiveStep só avança pra
  // índices achados via `findIndex`) — o fallback é só pro type-checker.
  const era = ERAS[activeStep] ?? ERAS[0];

  return (
    <div className="grid gap-8 md:grid-cols-[1fr_1fr]">
      {/* `min-w-0`: item de grid sem isso cresce pro tamanho do conteúdo
          (o `min-width` do gráfico largo, ~70 anos) em vez de respeitar a
          faixa `1fr` — "grid blowout" clássico, que jogava a coluna de texto
          pra fora da tela e criava scroll horizontal no body. */}
      <Pin className="min-w-0">
        <StackedYearBars
          highlightRange={{ from: era.from, to: era.to }}
          legend={legend}
          partialLabel={partialLabel}
          years={years}
        />
      </Pin>

      <div className="flex flex-col gap-24 py-6">
        {ERAS.map((step, index) => (
          <p
            className={cn(
              "text-lg transition-colors",
              index === activeStep ? "text-foreground" : "text-muted-foreground/50",
            )}
            key={step.key}
            ref={(el) => {
              stepRefs.current[index] = el;
            }}
          >
            {t(`eras.${step.key}`)}
          </p>
        ))}
      </div>
    </div>
  );
}
