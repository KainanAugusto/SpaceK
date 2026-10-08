"use client";

import { useEffect, useTransition } from "react";
import { useRouter } from "next/navigation";

/** Refresh local reads only. Browser activity never spends the upstream budget. */
export function LiveRefresh() {
  const router = useRouter();
  const [pending, startTransition] = useTransition();

  useEffect(() => {
    let lastRefresh = Date.now();
    function refresh() {
      if (document.visibilityState !== "visible" || !navigator.onLine || pending) return;
      if (Date.now() - lastRefresh < 60_000) return;
      lastRefresh = Date.now();
      startTransition(() => router.refresh());
    }
    const timer = window.setInterval(refresh, 60_000);
    document.addEventListener("visibilitychange", refresh);
    window.addEventListener("online", refresh);
    return () => {
      window.clearInterval(timer);
      document.removeEventListener("visibilitychange", refresh);
      window.removeEventListener("online", refresh);
    };
  }, [router, pending]);

  return null;
}
