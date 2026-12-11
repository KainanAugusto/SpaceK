/**
 * Barra fixa no topo mostrando o progresso do scroll da página, via
 * `animation-timeline: scroll(root)` (ADR 0013). Puro CSS, Server Component.
 *
 * Sem suporte ou com `prefers-reduced-motion: reduce`, o elemento nem
 * participa do layout (`display: none`) — não é decoração residual, é
 * ausente de verdade. Ver globals.css, ".motion-scroll-progress".
 *
 * Uso: Analytics, Mission detail — páginas longas o bastante para o
 * progresso significar algo (docs/design.md, "Padrões de componente").
 */
export function ScrollProgress() {
  return <div aria-hidden className="motion-scroll-progress" />;
}
