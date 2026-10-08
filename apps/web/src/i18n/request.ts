import { hasLocale } from "next-intl";
import { getRequestConfig } from "next-intl/server";
import { routing } from "./routing";

export default getRequestConfig(async ({ requestLocale }) => {
  const requested = await requestLocale;
  const locale = hasLocale(routing.locales, requested) ? requested : routing.defaultLocale;

  return {
    locale,
    messages: (await import(`../messages/${locale}.json`)).default,

    /**
     * Todo instante do sistema é UTC (docs/09-convencoes.md). Fixar aqui
     * garante que nenhuma tela renderize no fuso do browser sem rótulo — o
     * que faria a data de um lançamento mudar de dia dependendo de onde a
     * pessoa está.
     */
    timeZone: "UTC",

    /** Formatos nomeados, definidos uma vez. Componente nunca passa opções de Intl à mão. */
    formats: {
      dateTime: {
        dayMonth: { day: "numeric", month: "short" },
        dayMonthYear: { day: "numeric", month: "short", year: "numeric" },
        monthYear: { month: "long", year: "numeric" },
        full: { year: "numeric", month: "short", day: "numeric", hour: "2-digit", minute: "2-digit", timeZoneName: "short" },
        timeOnly: { hour: "2-digit", minute: "2-digit", timeZoneName: "short" },
      },
      number: {
        integer: { maximumFractionDigits: 0 },
        oneDecimal: { minimumFractionDigits: 1, maximumFractionDigits: 1 },
        /** BR-05 — momentum nunca exibe decimal no percentual. */
        signedPercent: { style: "percent", maximumFractionDigits: 0, signDisplay: "exceptZero" },
        /**
         * Reliability e successRate já chegam em escala 0–100, uma casa
         * decimal (BR-03, BR-04) — o valor precisa ser dividido por 100 antes
         * de passar por aqui, porque `style: "percent"` do `Intl` espera
         * fração. Centralizado para que "%" nunca seja string crua no
         * componente (posição do símbolo varia por locale).
         */
        percentOneDecimal: { style: "percent", maximumFractionDigits: 1, minimumFractionDigits: 1 },
      },
    },
  };
});
