import { Inter, JetBrains_Mono, Space_Grotesk } from "next/font/google";

/**
 * Self-hosted via `next/font/google` — zero request externo, zero CLS por
 * troca de fonte. Três famílias, cada uma com um papel (ver docs/design.md):
 * Space Grotesk no display, Inter no corpo/UI, JetBrains Mono em todo dado —
 * tabela, contador, coordenada. Monoespaçada por construção: nenhum dígito
 * troca de largura ao mudar, o que é o que impede o contador de "vibrar".
 */

/**
 * Nomes de variável DELIBERADAMENTE distintos dos tokens `--font-*` que o
 * Tailwind lê em `@theme` (`globals.css`). Nomear igual criaria uma
 * autorreferência: `--font-sans: var(--font-sans)` no mesmo elemento
 * (`:root` = `<html>`) é ciclo inválido em CSS, não um alias.
 */
export const fontDisplay = Space_Grotesk({
  subsets: ["latin"],
  variable: "--font-display-raw",
  display: "swap",
});

export const fontSans = Inter({
  subsets: ["latin"],
  variable: "--font-sans-raw",
  display: "swap",
});

export const fontMono = JetBrains_Mono({
  subsets: ["latin"],
  variable: "--font-mono-raw",
  display: "swap",
});
