"use client";

import { useEffect } from "react";
import { ErrorState } from "@/components/states/ErrorState";
import { usePathname } from "@/i18n/navigation";
import { useSearchParams } from "next/navigation";

/**
 * Error boundary por rota (docs/09-convencoes.md). O `error` cru vai para o
 * console/telemetria; a tela mostra texto de i18n.
 */
export default function RouteError({
  error,
  reset,
}: {
  error: Error & { digest?: string };
  reset: () => void;
}) {
  const pathname = usePathname();
  const searchParams = useSearchParams();
  useEffect(() => {
    console.error(error);
  }, [error]);

  return <ErrorState {...(searchParams.size > 0 ? { clearHref: pathname } : {})} onRetry={reset} />;
}
