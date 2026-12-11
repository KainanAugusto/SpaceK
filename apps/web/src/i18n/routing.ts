import { defineRouting } from "next-intl/routing";

/**
 * EN é o default porque o README e a vitrine do portfólio são em EN
 * (docs/06-frontend.md). PT-BR é alternável, não secundário: chave faltando
 * em `pt-BR.json` é bug, não fallback aceitável (docs/06-frontend.md).
 */
export const routing = defineRouting({
  locales: ["en", "pt-BR"],
  defaultLocale: "en",
  // Always open in English: `/` redirects to `/en` whatever the browser's
  // Accept-Language says. Portuguese is chosen explicitly via the switcher.
  localeDetection: false,
});

export type Locale = (typeof routing.locales)[number];
