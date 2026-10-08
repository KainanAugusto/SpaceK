"use client";

import { useEffect, useRef, useState } from "react";

/**
 * Rastreia qual "passo" de uma narrativa scrollytelling está ativo — o
 * elemento mais próximo do centro vertical do viewport. Usado com `Pin`:
 * o gráfico fica fixo, a afirmação de texto rola, e o índice ativo decide
 * o que o gráfico destaca (ADR 0013).
 *
 * `IntersectionObserver`, não `scroll` + cálculo manual — mais barato, e o
 * navegador já faz o trabalho de geometria.
 */
export function useActiveStep(stepCount: number) {
  const [activeStep, setActiveStep] = useState(0);
  const stepRefs = useRef<(HTMLElement | null)[]>([]);

  useEffect(() => {
    if (typeof IntersectionObserver === "undefined" || stepCount === 0) return;

    const observer = new IntersectionObserver(
      (entries) => {
        const visible = entries.filter((entry) => entry.isIntersecting);
        if (visible.length === 0) return;

        const viewportCenter = window.innerHeight / 2;
        const closest = visible.reduce((best, entry) => {
          const distance = (rect: DOMRect) => Math.abs(rect.top + rect.height / 2 - viewportCenter);
          return distance(entry.boundingClientRect) < distance(best.boundingClientRect) ? entry : best;
        });

        const index = stepRefs.current.findIndex((el) => el === closest.target);
        if (index !== -1) setActiveStep(index);
      },
      { threshold: 0.5 },
    );

    for (const el of stepRefs.current) {
      if (el) observer.observe(el);
    }

    return () => observer.disconnect();
  }, [stepCount]);

  return { activeStep, stepRefs };
}
